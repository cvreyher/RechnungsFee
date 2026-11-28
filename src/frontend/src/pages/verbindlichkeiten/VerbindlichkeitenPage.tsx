import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getRechnungen, type Rechnung } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { SegmentTabs } from '@/components/SegmentTabs'
import { Alert02Icon, Clock01Icon, LeftToRightListBulletIcon, PercentCircleIcon } from '@hugeicons/core-free-icons'

function formatEuro(val: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(val)
}

function formatDatum(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function addTage(iso: string, tage: number): string {
  const d = new Date(iso)
  d.setDate(d.getDate() + tage)
  return d.toISOString().slice(0, 10)
}

type Filter = 'alle' | 'ueberfaellig' | 'diese_woche' | 'skonto'

type Zeile = Rechnung & {
  restbetrag: number
  skontoFrist: string | null
  ueberfaellig: boolean
  faelligDieseWoche: boolean
  skontoNochMoeglich: boolean
}

export function VerbindlichkeitenPage() {
  const mxAuto = useMxAuto()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('alle')

  const heute = new Date().toISOString().slice(0, 10)
  const inSiebenTagen = addTage(heute, 7)

  const { data = [], isLoading } = useQuery({
    queryKey: ['verbindlichkeiten'],
    queryFn: () => getRechnungen({
      typ: 'eingang', dokument_typ: 'Rechnung', zahlungsstatus: ['offen', 'teilweise'],
    }),
    staleTime: 1000 * 30,
  })

  const zeilen: Zeile[] = data
    .filter(r => !r.ist_entwurf)
    .map(r => {
      const restbetrag = parseFloat(r.brutto_gesamt) - parseFloat(r.bezahlt_betrag)
      const skontoFrist = r.skonto_tage ? addTage(r.datum, r.skonto_tage) : null
      return {
        ...r,
        restbetrag,
        skontoFrist,
        ueberfaellig: !!r.faellig_am && r.faellig_am < heute,
        faelligDieseWoche: !!r.faellig_am && r.faellig_am >= heute && r.faellig_am <= inSiebenTagen,
        skontoNochMoeglich: !!skontoFrist && skontoFrist >= heute,
      }
    })
    .sort((a, b) => (a.faellig_am ?? '9999-99-99').localeCompare(b.faellig_am ?? '9999-99-99'))

  const gefiltert = zeilen.filter(z => {
    if (filter === 'ueberfaellig') return z.ueberfaellig
    if (filter === 'diese_woche') return z.faelligDieseWoche
    if (filter === 'skonto') return z.skontoNochMoeglich
    return true
  })

  const summeGesamt = zeilen.reduce((s, z) => s + z.restbetrag, 0)
  const dieseWoche = zeilen.filter(z => z.faelligDieseWoche)
  const summeDieseWoche = dieseWoche.reduce((s, z) => s + z.restbetrag, 0)

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <h1 className="text-5xl font-normal tracking-tight text-foreground">
        Offene Verbindlichkeiten
      </h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Alle unbezahlten Eingangsrechnungen mit Fälligkeit und Skonto-Frist – als Zahlungsvorschlag für die nächsten Tage.
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="karte bg-card text-card-foreground border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Offene Verbindlichkeiten gesamt</p>
          <p className="text-xl font-bold text-foreground mt-1">{formatEuro(summeGesamt)}</p>
        </div>
        <div className="karte bg-card text-card-foreground border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Diese Woche fällig</p>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {formatEuro(summeDieseWoche)} <span className="text-sm font-normal text-muted-foreground">({dieseWoche.length})</span>
          </p>
        </div>
      </div>

      <SegmentTabs<Filter>
        value={filter}
        onChange={setFilter}
        aria-label="Filter"
        className="mb-3"
        tabs={[
          { value: 'alle', label: 'Alle', icon: LeftToRightListBulletIcon },
          { value: 'ueberfaellig', label: 'Überfällig', icon: Alert02Icon },
          { value: 'diese_woche', label: 'Diese Woche fällig', icon: Clock01Icon },
          { value: 'skonto', label: 'Skonto noch möglich', icon: PercentCircleIcon },
        ]}
      />

      <div className="karte bg-card text-card-foreground border border-border rounded-xl overflow-hidden">
        {isLoading && <p className="p-4 text-sm text-muted-foreground">Lade…</p>}
        {!isLoading && gefiltert.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground italic">Keine offenen Verbindlichkeiten in dieser Auswahl.</p>
        )}
        {gefiltert.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 text-muted-foreground text-[10px] uppercase tracking-wide">
                <th className="text-left px-4 py-2">Lieferant</th>
                <th className="text-left px-4 py-2 hidden sm:table-cell">Rechnungsdatum</th>
                <th className="text-left px-4 py-2">Fällig am</th>
                <th className="text-left px-4 py-2 hidden md:table-cell">Skonto-Frist</th>
                <th className="text-right px-4 py-2">Restbetrag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {gefiltert.map(z => (
                <tr
                  key={z.id}
                  onClick={() => navigate(`/rechnungen?open=${z.id}`)}
                  className="cursor-pointer hover:bg-muted/50"
                >
                  <td className="px-4 py-2.5 text-foreground">
                    {z.lieferant_name ?? z.partner_freitext ?? '—'}
                    <span className="block text-[10px] text-muted-foreground font-mono">
                      {z.rechnungsnummer ?? z.externe_belegnr ?? ''}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                    {formatDatum(z.datum)}
                  </td>
                  <td className={`px-4 py-2.5 whitespace-nowrap ${z.ueberfaellig ? 'text-red-600 dark:text-red-400 font-medium' : 'text-foreground'}`}>
                    {z.faellig_am ? formatDatum(z.faellig_am) : '—'}
                  </td>
                  <td className="px-4 py-2.5 hidden md:table-cell whitespace-nowrap">
                    {z.skontoFrist ? (
                      <span className={z.skontoNochMoeglich ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}>
                        {z.skonto_prozent}% bis {formatDatum(z.skontoFrist)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-foreground whitespace-nowrap">
                    {formatEuro(z.restbetrag)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
