import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getKontokorrentUebersicht, type PartnerSaldo } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { SegmentTabs } from '@/components/SegmentTabs'
import { HugeiconsIcon } from '@hugeicons/react'
import { cn } from 'cn'
import { TitleCard } from '@/components/card/components/title-card'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { Coins01Icon, DeliveryTruck01Icon, LeftToRightListBulletIcon, UserGroupIcon, UserIcon, Wallet01Icon } from '@hugeicons/core-free-icons'

function formatEuro(val: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(val)
}

type Filter = 'alle' | 'offen' | 'guthaben'
type TypFilter = 'alle' | 'kunde' | 'lieferant'

export function KontokorrentUebersichtPage() {
  const mxAuto = useMxAuto()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('alle')
  const [typFilter, setTypFilter] = useState<TypFilter>('alle')

  const { data = [], isLoading } = useQuery({
    queryKey: ['kontokorrent-uebersicht'],
    queryFn: getKontokorrentUebersicht,
    staleTime: 1000 * 30,
  })

  const gefiltert = data
    .filter(p => filter === 'alle' || p.status === filter)
    .filter(p => typFilter === 'alle' || p.partner_typ === typFilter)

  const summeOffen = data.filter(p => p.status === 'offen').reduce((s, p) => s + p.saldo, 0)
  const summeGuthaben = data.filter(p => p.status === 'guthaben').reduce((s, p) => s + Math.abs(p.saldo), 0)

  function oeffnen(p: PartnerSaldo) {
    const pfad = p.partner_typ === 'kunde' ? '/kunden' : '/lieferanten'
    navigate(`${pfad}?open=${p.partner_id}&tab=kontokorrent`)
  }

  const spalten: TableColumn<PartnerSaldo>[] = [
    {
      key: 'name',
      header: 'Partner',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (p) => p.name.toLowerCase(),
      cell: (p) => <span className="font-medium text-foreground">{p.name}</span>,
    },
    {
      key: 'partner_typ',
      header: 'Typ',
      width: '9rem',
      sortable: true,
      verticalAlign: 'middle',
      cell: (p) => (
        <Badge shape="rounded" variant={p.partner_typ === 'kunde' ? 'info' : 'merged'}>
          <HugeiconsIcon icon={p.partner_typ === 'kunde' ? UserIcon : DeliveryTruck01Icon} strokeWidth={1.75} />
          {p.partner_typ === 'kunde' ? 'Kunde' : 'Lieferant'}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '8.5rem',
      verticalAlign: 'middle',
      collapsePriority: 1,
      cell: (p) => (
        <Badge shape="rounded" variant={p.status === 'guthaben' ? 'success' : 'warning'}>
          {p.status === 'guthaben' ? 'Guthaben' : 'Offen'}
        </Badge>
      ),
    },
    {
      key: 'saldo',
      header: 'Saldo',
      width: '9rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (p) => p.saldo,
      cell: (p) => (
        <span className={cn('font-medium tabular-nums', p.status === 'guthaben' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
          {formatEuro(p.saldo)}
        </span>
      ),
    },
  ]

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <h1 className="text-5xl font-normal tracking-tight text-foreground">
        Kontokorrent-Übersicht
      </h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Alle Kunden und Lieferanten mit offenem Saldo auf einen Blick, statt jeden Partner einzeln zu öffnen.
      </p>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TitleCard heading="Offene Salden gesamt" headingAs="h2" contentClassName="px-4 py-3">
          <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums text-foreground">{formatEuro(summeOffen)}</p>
        </TitleCard>
        <TitleCard heading="Guthaben gesamt" headingAs="h2" contentClassName="px-4 py-3">
          <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">{formatEuro(summeGuthaben)}</p>
        </TitleCard>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SegmentTabs<Filter>
          value={filter}
          onChange={setFilter}
          aria-label="Saldo-Filter"
          tabs={[
            { value: 'alle', label: 'Alle', icon: LeftToRightListBulletIcon },
            { value: 'offen', label: 'Offen', icon: Coins01Icon },
            { value: 'guthaben', label: 'Guthaben', icon: Wallet01Icon },
          ]}
        />
        <SegmentTabs<TypFilter>
          value={typFilter}
          onChange={setTypFilter}
          aria-label="Partnertyp"
          tabs={[
            { value: 'alle', label: 'Alle Typen', icon: UserGroupIcon },
            { value: 'kunde', label: 'Kunden', icon: UserIcon },
            { value: 'lieferant', label: 'Lieferanten', icon: DeliveryTruck01Icon },
          ]}
        />
      </div>

      <DataTable<PartnerSaldo>
        data={gefiltert}
        columns={spalten}
        getRowId={(p) => `${p.partner_typ}-${p.partner_id}`}
        rowSizing="content"
        autoHeight
        height={240}
        loading={isLoading}
        defaultSort={{ key: 'saldo', direction: 'desc' }}
        onRowClick={oeffnen}
        emptyState={<p className="p-8 text-center text-sm text-muted-foreground">Keine Partner mit offenem Saldo.</p>}
      />
    </div>
  )
}
