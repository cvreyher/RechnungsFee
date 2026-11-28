import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getFristen, type FristenResponse, type SteuerFrist } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { SelectFeld } from '@/components/SelectFeld'
import { TitleCard } from '@/components/card/components/title-card'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  AlarmClockIcon, Alert02Icon, Calendar03Icon, CalendarRemove01Icon, Clock01Icon, InformationCircleIcon,
} from '@hugeicons/core-free-icons'
import { cn } from 'cn'

type BadgeVariant = 'secondary' | 'success' | 'warning' | 'destructive' | 'info' | 'merged' | 'outline'

const TYP_VARIANT: Record<SteuerFrist['typ'], BadgeVariant> = {
  UStVA: 'info',
  'ESt-VZ': 'merged',
  'GewSt-VZ': 'secondary',
}

function datumDE(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function tageNoch(iso: string): number {
  const heute = new Date()
  heute.setHours(0, 0, 0, 0)
  const frist = new Date(iso)
  return Math.round((frist.getTime() - heute.getTime()) / 86_400_000)
}

function DringlichkeitBadge({ tage }: { tage: number }) {
  if (tage < 0) return (
    <Badge shape="rounded" variant="destructive">
      <HugeiconsIcon icon={CalendarRemove01Icon} strokeWidth={1.75} />
      abgelaufen
    </Badge>
  )
  if (tage === 0) return (
    <Badge shape="rounded" variant="destructive">
      <HugeiconsIcon icon={AlarmClockIcon} strokeWidth={1.75} />
      heute
    </Badge>
  )
  return (
    <Badge shape="rounded" variant={tage <= 14 ? 'warning' : 'secondary'} className="tabular-nums">
      <HugeiconsIcon icon={Clock01Icon} strokeWidth={1.75} />
      noch {tage} {tage === 1 ? 'Tag' : 'Tagen'}
    </Badge>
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

function Kennzahl({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <TitleCard heading={heading} headingAs="h2" contentClassName="px-4 py-3">
      <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{children}</p>
    </TitleCard>
  )
}

const MONATE_OPTIONS = [
  { value: 3, label: '3 Monate' },
  { value: 6, label: '6 Monate' },
  { value: 12, label: '12 Monate' },
]

const spalten: TableColumn<SteuerFrist>[] = [
  {
    key: 'faellig',
    header: 'Fällig am',
    width: '9.5rem',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (f) => f.faellig,
    cell: (f) => {
      const verschoben = f.faellig !== f.faellig_original
      return (
        <div>
          <span className="font-medium text-foreground tabular-nums">{datumDE(f.faellig)}</span>
          {verschoben && (
            <p className="text-xs text-muted-foreground tabular-nums">statt {datumDE(f.faellig_original)}</p>
          )}
        </div>
      )
    },
  },
  {
    key: 'bezeichnung',
    header: 'Frist',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (f) => f.bezeichnung.toLowerCase(),
    cell: (f) => {
      const verschoben = f.faellig !== f.faellig_original
      return (
        <div className="min-w-0 py-1">
          <p className="font-medium text-foreground">{f.bezeichnung}</p>
          {f.zeitraum && f.zeitraum !== f.bezeichnung && (
            <p className="text-xs text-muted-foreground">{f.zeitraum}</p>
          )}
          {f.hinweis && <p className="mt-0.5 text-xs text-muted-foreground">{f.hinweis}</p>}
          {verschoben && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ursprünglich <span className="tabular-nums">{datumDE(f.faellig_original)}</span> – auf nächsten Werktag verschoben
            </p>
          )}
        </div>
      )
    },
  },
  {
    key: 'typ',
    header: 'Art',
    width: '8rem',
    sortable: true,
    verticalAlign: 'middle',
    collapsePriority: 2,
    cell: (f) => (
      <Badge shape="rounded" variant={TYP_VARIANT[f.typ] ?? 'outline'}>{f.typ}</Badge>
    ),
  },
  {
    key: 'verbleibend',
    header: 'Verbleibend',
    width: '9.5rem',
    align: 'right',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (f) => tageNoch(f.faellig),
    cell: (f) => <DringlichkeitBadge tage={tageNoch(f.faellig)} />,
  },
]

export function FristenPage() {
  const mxAuto = useMxAuto()
  const [monate, setMonate] = useState(3)

  const { data, isLoading, error } = useQuery<FristenResponse>({
    queryKey: ['fristen', monate],
    queryFn: () => getFristen(monate),
    staleTime: 60_000,
  })

  const fristen = data?.fristen ?? []
  const offen = fristen.filter(f => tageNoch(f.faellig) >= 0)
  const naechste = [...offen].sort((a, b) => a.faellig.localeCompare(b.faellig))[0]
  const bald = offen.filter(f => tageNoch(f.faellig) <= 14).length

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-5xl font-normal tracking-tight text-foreground">Steuer-Fristenliste</h1>
          {data?.bundesland_name && (
            <p className="mt-1 text-sm text-muted-foreground">
              Bundesland: {data.bundesland_name}
              {data.dauerfristverlaengerung && ' · Dauerfristverlängerung aktiv'}
            </p>
          )}
        </div>
        <SelectFeld
          value={monate}
          onChange={e => setMonate(Number(e.target.value))}
          aria-label="Zeitraum"
          className="h-9 w-32"
        >
          {MONATE_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </SelectFeld>
      </div>

      <div className="space-y-6">
        {data && !data.konfiguriert && !isLoading && (
          <Hinweis ton="warnung">
            <strong className="font-medium">Bundesland nicht hinterlegt.</strong> Hinterlege dein Bundesland in{' '}
            <Link to="/unternehmen?tab=steuer" className="underline underline-offset-2">Einstellungen → Unternehmen → Steuer &amp; Recht</Link>,
            damit Fristverschiebungen durch Feiertage korrekt berechnet werden.
          </Hinweis>
        )}

        {data?.ist_kleinunternehmer && (
          <Hinweis ton="info">
            Als Kleinunternehmer §19 bist du von der UStVA befreit. Nur ESt- und GewSt-Vorauszahlungen werden angezeigt,
            falls du diese in den Stammdaten aktiviert hast.
          </Hinweis>
        )}

        {error && <Hinweis ton="fehler">Fehler beim Laden der Fristen.</Hinweis>}

        {data && !isLoading && fristen.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kennzahl heading="Nächste Frist">{naechste ? datumDE(naechste.faellig) : '—'}</Kennzahl>
            <Kennzahl heading="Fällig in 14 Tagen">{bald}</Kennzahl>
            <Kennzahl heading="Fristen gesamt">{fristen.length}</Kennzahl>
          </div>
        )}

        {!error && (
          <DataTable<SteuerFrist>
            data={fristen}
            columns={spalten}
            getRowId={(f, i) => `${f.typ}-${f.faellig_original}-${i}`}
            rowSizing="content"
            autoHeight
            height={240}
            loading={isLoading}
            defaultSort={{ key: 'faellig', direction: 'asc' }}
            emptyState={
              <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                <HugeiconsIcon icon={Calendar03Icon} size={28} strokeWidth={1.5} />
                <p>Keine Fristen im gewählten Zeitraum.</p>
                {data && !data.est_aktiv && !data.gewst_aktiv && !data.ist_kleinunternehmer && (
                  <p className="text-xs">Aktiviere ESt- oder GewSt-Vorauszahlungen in den Stammdaten für mehr Termine.</p>
                )}
              </div>
            }
          />
        )}

        <Hinweis ton="neutral">
          Alle Angaben ohne Gewähr. Fristen können sich durch individuelle Bescheide oder Dauerfristverlängerung verschieben.
          Kein Ersatz für steuerliche Beratung.
        </Hinweis>
      </div>
    </div>
  )
}
