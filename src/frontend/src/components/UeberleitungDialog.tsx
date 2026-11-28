import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCockpitUeberleitung, type UeberleitungZeile } from '../api/client'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import {
  MetricPanel,
  MetricPanelContent,
  MetricPanelGrid,
  MetricPanelItem,
  MetricPanelLabel,
  MetricPanelValue,
} from '@/components/metric-panel/components/metric-panel'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { StatusBadge } from '@/components/status-badge/components/status-badge'
import { Skeleton } from '@/components/ui/skeleton'

// Issue #603 Stufe 3: Woher kommt der Unterschied zwischen den Dashboard-Kacheln (brutto,
// alle Zahlungen) und dem Cockpit (netto, nur EÜR-relevant)? Gleicher Zeitraum wie die Kacheln.

const euro = (v: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(v)

type Seite = 'eingaenge' | 'ausgaenge'

function CockpitWert({ z, seite }: { z: UeberleitungZeile; seite: Seite }) {
  const eigen = seite === 'eingaenge' ? z.cockpit_einnahmen : z.cockpit_ausgaben
  const fremd = seite === 'eingaenge' ? z.cockpit_ausgaben : z.cockpit_einnahmen
  const fremdLabel = seite === 'eingaenge' ? 'bei Ausgaben' : 'bei Einnahmen'
  if (eigen === 0 && fremd === 0) return <span className="text-muted-foreground">–</span>
  return (
    <span className="tabular-nums">
      {eigen !== 0 && euro(eigen)}
      {fremd !== 0 && (
        <span className="block text-xs text-muted-foreground">{euro(fremd)} {fremdLabel}</span>
      )}
    </span>
  )
}

function Tabelle({ zeilen, seite, onKategorie }: {
  zeilen: UeberleitungZeile[]
  seite: Seite
  onKategorie: (z: UeberleitungZeile, seite: Seite) => void
}) {
  if (zeilen.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-table-card-border px-4 py-6 text-center text-sm text-muted-foreground">
        Keine Buchungen im Zeitraum.
      </div>
    )
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Kategorie</TableHead>
          <TableHead className="text-right">Kachel (brutto)</TableHead>
          <TableHead className="text-right">Cockpit (netto)</TableHead>
          <TableHead>Warum</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {zeilen.map((z) => {
          const unveraendert = z.grund === 'Zählt unverändert.'
          return (
            <TableRow key={`${z.kategorie_id}`}>
              <TableCell className="h-auto py-2.5 align-top">
                {z.kategorie_id !== null ? (
                  <button
                    type="button"
                    onClick={() => onKategorie(z, seite)}
                    className="text-left font-medium text-primary hover:underline underline-offset-4"
                    title="Buchungen dieser Kategorie im Journal anzeigen"
                  >
                    {z.kategorie}
                  </button>
                ) : <span className="font-medium">{z.kategorie}</span>}
                <span className="block text-xs text-muted-foreground">
                  {z.anzahl} Buchung{z.anzahl !== 1 ? 'en' : ''}{z.euer_zeile ? ` · EÜR-Zeile ${z.euer_zeile}` : ''}
                </span>
              </TableCell>
              <TableCell className="h-auto py-2.5 text-right align-top">{euro(z.brutto)}</TableCell>
              <TableCell className="h-auto py-2.5 text-right align-top"><CockpitWert z={z} seite={seite} /></TableCell>
              <TableCell className="h-auto py-2.5 align-top">
                <StatusBadge
                  label={z.grund}
                  appearance={{ variant: unveraendert ? 'secondary' : 'warning' }}
                  className="h-auto min-h-6 max-w-64 whitespace-normal text-left text-xs"
                />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function Summen({ kachel, cockpit, cockpitLabel }: { kachel: number; cockpit: number; cockpitLabel: string }) {
  return (
    <MetricPanel>
      <MetricPanelGrid columns={3}>
        <MetricPanelItem>
          <MetricPanelLabel>Kachel (brutto)</MetricPanelLabel>
          <MetricPanelContent><MetricPanelValue className="text-xl @4xl/metric-panel:text-xl">{euro(kachel)}</MetricPanelValue></MetricPanelContent>
        </MetricPanelItem>
        <MetricPanelItem>
          <MetricPanelLabel>Cockpit {cockpitLabel} (netto)</MetricPanelLabel>
          <MetricPanelContent><MetricPanelValue className="text-xl @4xl/metric-panel:text-xl">{euro(cockpit)}</MetricPanelValue></MetricPanelContent>
        </MetricPanelItem>
        <MetricPanelItem>
          <MetricPanelLabel>Unterschied</MetricPanelLabel>
          <MetricPanelContent>
            <MetricPanelValue className="text-xl @4xl/metric-panel:text-xl" muted={kachel - cockpit === 0}>{euro(kachel - cockpit)}</MetricPanelValue>
          </MetricPanelContent>
        </MetricPanelItem>
      </MetricPanelGrid>
    </MetricPanel>
  )
}

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-sm font-medium">{titel}</h3>
      {children}
    </section>
  )
}

export function UeberleitungDialog({ von, bis, zeitraumLabel, onClose, onKategorie }: {
  von: string
  bis: string
  zeitraumLabel: string
  onClose: () => void
  onKategorie: (z: UeberleitungZeile, seite: Seite) => void
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['cockpit-ueberleitung', von, bis],
    queryFn: () => getCockpitUeberleitung(von, bis),
  })

  const s = data?.summen

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent variant="shell" className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Woher kommt der Unterschied?</DialogTitle>
          <DialogDescription>
            {zeitraumLabel}: Kacheln (brutto, alle Zahlungen) im Vergleich zum Cockpit (netto, nur was für den Gewinn zählt)
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-6">
          {isLoading && (
            <div className="space-y-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
          )}
          {isError && <p className="text-sm text-destructive">Die Aufschlüsselung konnte nicht geladen werden.</p>}
          {data && s && (
            <>
              <Abschnitt titel="Zahlungseingänge">
                <Summen kachel={s.kachel_eingaenge} cockpit={s.cockpit_einnahmen} cockpitLabel="Einnahmen" />
                <Tabelle zeilen={data.eingaenge} seite="eingaenge" onKategorie={onKategorie} />
              </Abschnitt>
              <Abschnitt titel="Zahlungsausgänge">
                <Summen kachel={s.kachel_ausgaenge} cockpit={s.cockpit_ausgaben} cockpitLabel="Ausgaben" />
                <Tabelle zeilen={data.ausgaenge} seite="ausgaenge" onKategorie={onKategorie} />
              </Abschnitt>
              {data.nicht_in_kacheln.length > 0 && (
                <Abschnitt titel="Nur im Cockpit (nicht in den Kacheln)">
                  <Tabelle zeilen={data.nicht_in_kacheln} seite="eingaenge" onKategorie={onKategorie} />
                </Abschnitt>
              )}
              <p className="text-xs text-muted-foreground text-pretty">
                Die Tabellen zeigen je Kategorie, was in der Kachel steht und was davon im Cockpit zählt. Ein Storno steht bei der Gegenrichtung (das Storno einer Ausgabe ist ein Zahlungseingang) und mindert im Cockpit die ursprüngliche Seite. Ein Klick auf eine Kategorie öffnet ihre Buchungen im Journal. Das Cockpit-Widget auf dem Dashboard zeigt immer den laufenden Monat, diese Aufschlüsselung dagegen den Zeitraum der Kacheln.
              </p>
            </>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
