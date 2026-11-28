import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  getUstSaetze, createUstSatz, updateUstSatz, deleteUstSatz,
  type UstSatz,
} from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { Button } from '@/components/button/components/button'
import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon, PercentIcon, PlusSignIcon, StarIcon } from '@hugeicons/core-free-icons'
import { TitleCard } from '@/components/card/components/title-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { StatusBadge } from '@/components/status-badge/components/status-badge'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'

function formatSatz(satz: string): string {
  return parseFloat(satz).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' %'
}

export function UstSaetzePage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const [neuerSatz, setNeuerSatz] = useState('')
  const [neueBez, setNeueBez] = useState('')
  const [fehler, setFehler] = useState('')
  const [loeschId, setLoeschId] = useState<number | null>(null)

  const { data: saetze = [], isLoading } = useQuery({
    queryKey: ['ust-saetze'],
    queryFn: getUstSaetze,
  })

  const createMut = useMutation({
    mutationFn: createUstSatz,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ust-saetze'] })
      setNeuerSatz('')
      setNeueBez('')
      setFehler('')
      toast.success('Steuersatz angelegt')
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof updateUstSatz>[1] }) =>
      updateUstSatz(id, data),
    onSuccess: (_, { data }) => {
      qc.invalidateQueries({ queryKey: ['ust-saetze'] })
      toast.success(data.ist_default ? 'Standard-Steuersatz geändert'
        : data.ist_aktiv === undefined ? 'Steuersatz geändert'
        : data.ist_aktiv ? 'Steuersatz aktiviert' : 'Steuersatz deaktiviert')
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: deleteUstSatz,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ust-saetze'] })
      toast.success('Steuersatz gelöscht')
    },
    onError: (e: Error) => setFehler(e.message),
  })

  function handleAdd() {
    const satzNum = parseFloat(neuerSatz.replace(',', '.'))
    if (isNaN(satzNum) || satzNum < 0 || satzNum > 100) {
      setFehler('Bitte einen gültigen Steuersatz zwischen 0 und 100 eingeben.')
      return
    }
    setFehler('')
    createMut.mutate({ satz: satzNum.toFixed(2), bezeichnung: neueBez || undefined })
  }

  function setDefault(id: number) {
    updateMut.mutate({ id, data: { ist_default: true } })
  }

  function toggleAktiv(s: UstSatz) {
    updateMut.mutate({ id: s.id, data: { ist_aktiv: !s.ist_aktiv } })
  }

  const loeschKandidat = saetze.find((s) => s.id === loeschId)

  return (
    <div className={`w-full max-w-5xl ${mxAuto} px-6 pt-8 pb-6 space-y-6`}>
      <div className="mb-8">
        <h2 className="text-5xl font-normal tracking-tight text-foreground">Steuersätze</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Aktive Sätze erscheinen im Rechnungsformular und im Artikelbereich. Der Standard-Satz wird automatisch vorausgefüllt.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-28">Satz</TableHead>
            <TableHead>Bezeichnung</TableHead>
            <TableHead className="w-36">Vorausgefüllt</TableHead>
            <TableHead className="w-20 text-center">Aktiv</TableHead>
            <TableHead className="w-12"><span className="sr-only">Aktionen</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={5}><Skeleton className="h-5 w-full" /></TableCell>
            </TableRow>
          )}
          {saetze.map((s) => (
            <TableRow key={s.id} className={s.ist_aktiv ? undefined : '[&>td]:text-muted-foreground'}>
              <TableCell className="font-medium tabular-nums">{formatSatz(s.satz)}</TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={s.bezeichnung ? undefined : 'text-muted-foreground'}>{s.bezeichnung || '—'}</span>
                  {s.ist_standard && <Badge shape="rounded" variant="secondary" title="Gesetzlicher Satz, kann nicht gelöscht werden">Gesetzlich</Badge>}
                  {!s.ist_aktiv && <Badge shape="rounded" variant="secondary">Inaktiv</Badge>}
                </div>
              </TableCell>
              <TableCell>
                {s.ist_default ? (
                  <StatusBadge label="Standard" appearance={{ variant: 'info', icon: StarIcon }} />
                ) : (
                  <Button
                    variant="ghost-muted"
                    size="sm"
                    type="button"
                    disabled={!s.ist_aktiv || updateMut.isPending}
                    title={s.ist_aktiv ? 'Als Standard festlegen' : 'Erst aktivieren, dann als Standard festlegen'}
                    onClick={() => setDefault(s.id)}
                  >
                    <HugeiconsIcon icon={StarIcon} size={14} />
                    Als Standard
                  </Button>
                )}
              </TableCell>
              <TableCell className="text-center">
                <Switch
                  checked={s.ist_aktiv}
                  onCheckedChange={() => toggleAktiv(s)}
                  disabled={updateMut.isPending}
                  aria-label={s.ist_aktiv ? `${formatSatz(s.satz)} deaktivieren` : `${formatSatz(s.satz)} aktivieren`}
                />
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost-muted"
                  size="icon-sm"
                  type="button"
                  onClick={() => setLoeschId(s.id)}
                  disabled={s.ist_standard}
                  title={s.ist_standard ? 'Gesetzliche Sätze können nicht gelöscht werden' : 'Löschen'}
                  aria-label={`${formatSatz(s.satz)} löschen`}
                  className="hover:text-destructive"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={16} />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Neuen Satz hinzufügen */}
      <TitleCard heading="Neuen Steuersatz hinzufügen" headingAs="h2" icon={<HugeiconsIcon icon={PercentIcon} />} contentClassName="py-4">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => { e.preventDefault(); handleAdd() }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <Field className="w-32">
              <FieldLabel htmlFor="ust-neu-satz">Satz</FieldLabel>
              <div className="relative">
                <Input
                  id="ust-neu-satz"
                  inputMode="decimal"
                  placeholder="z. B. 5,5"
                  value={neuerSatz}
                  onChange={(e) => setNeuerSatz(e.target.value)}
                  aria-invalid={!!fehler || undefined}
                  className="h-9 pr-7 tabular-nums"
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </Field>
            <Field className="min-w-48 flex-1">
              <FieldLabel htmlFor="ust-neu-bez">Bezeichnung <span className="font-normal text-muted-foreground">(optional)</span></FieldLabel>
              <Input
                id="ust-neu-bez"
                placeholder="z. B. Land- und Forstwirtschaft"
                value={neueBez}
                onChange={(e) => setNeueBez(e.target.value)}
                className="h-9"
              />
            </Field>
            <Button size="lg" type="submit" disabled={!neuerSatz} loading={createMut.isPending}>
              <HugeiconsIcon icon={PlusSignIcon} size={16} />
              Hinzufügen
            </Button>
          </div>
          {fehler && <FieldError>{fehler}</FieldError>}
        </form>
      </TitleCard>

      <Dialog open={loeschKandidat != null} onOpenChange={(open) => { if (!open) setLoeschId(null) }}>
        <DialogContent className="sm:max-w-sm" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Steuersatz löschen?</DialogTitle>
            <DialogDescription>
              {loeschKandidat && `${formatSatz(loeschKandidat.satz)}${loeschKandidat.bezeichnung ? ` (${loeschKandidat.bezeichnung})` : ''} wird entfernt. Bereits erstellte Rechnungen bleiben unverändert.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setLoeschId(null)}>Abbrechen</Button>
            <Button
              variant="destructive"
              type="button"
              loading={deleteMut.isPending}
              onClick={() => { if (loeschKandidat) deleteMut.mutate(loeschKandidat.id, { onSettled: () => setLoeschId(null) }) }}
            >
              Löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
