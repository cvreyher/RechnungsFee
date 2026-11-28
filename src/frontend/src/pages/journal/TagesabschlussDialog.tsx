import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getTagesabschlussVorschau, createTagesabschluss, downloadTagesabschlussPdf } from '../../api/client'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'

const schema = z.object({
  ist_endbestand: z.string().refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, 'Betrag muss >= 0 sein'),
  differenz_begruendung: z.string().optional(),
  differenz_buchungsart: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

// Scheine in Euro, Münzen in Cent
const SCHEINE = [500, 200, 100, 50, 20, 10, 5]
const MUENZEN_CENT = [200, 100, 50, 20, 10, 5, 2, 1]

function berechneSumme(scheine: Record<number, number>, muenzen: Record<number, number>): number {
  const s = SCHEINE.reduce((acc, wert) => acc + wert * (scheine[wert] || 0), 0)
  const m = MUENZEN_CENT.reduce((acc, cent) => acc + cent * (muenzen[cent] || 0), 0)
  return s + m / 100
}

interface Props {
  onClose: () => void
  onSuccess: () => void
  datum?: string
}

function heute(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatEuro(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function muenzLabel(cent: number): string {
  return formatEuro(cent / 100)
}

export function TagesabschlussDialog({ onClose, onSuccess, datum: datumProp }: Props) {
  const qc = useQueryClient()
  const datum = datumProp ?? heute()
  const [gespeichert, setGespeichert] = useState(false)

  const [scheine, setScheine] = useState<Record<number, number>>(
    Object.fromEntries(SCHEINE.map((s) => [s, 0])) as Record<number, number>,
  )
  const [muenzen, setMuenzen] = useState<Record<number, number>>(
    Object.fromEntries(MUENZEN_CENT.map((m) => [m, 0])) as Record<number, number>,
  )

  const zaehlsumme = berechneSumme(scheine, muenzen)
  const hatZaehlung = zaehlsumme > 0

  const { data: vorschau, isLoading } = useQuery({
    queryKey: ['tagesabschluss-vorschau', datum],
    queryFn: () => getTagesabschlussVorschau(datum),
  })

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ist_endbestand: '', differenz_begruendung: '', differenz_buchungsart: '' },
  })

  // Zählsumme automatisch in ist_endbestand übernehmen
  useEffect(() => {
    if (hatZaehlung) {
      setValue('ist_endbestand', zaehlsumme.toFixed(2))
    }
  }, [zaehlsumme, hatZaehlung, setValue])

  const istEndbestandStr = watch('ist_endbestand')
  const istEndbestand = parseFloat(istEndbestandStr) || 0
  const sollEndbestand = vorschau ? parseFloat(vorschau.soll_endbestand) : 0
  const differenz = istEndbestand - sollEndbestand
  const hatDifferenz = Math.abs(differenz) > 0.005

  const mutation = useMutation({
    mutationFn: createTagesabschluss,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal'] })
      qc.invalidateQueries({ queryKey: ['tagesabschluss'] })
      setGespeichert(true)
      toast.success(`Tagesabschluss für ${datum.split('-').reverse().join('.')} gebucht`)
    },
  })

  function onSubmit(values: FormValues) {
    const zaehlungJson = hatZaehlung
      ? JSON.stringify({ scheine, muenzen_cent: muenzen })
      : undefined
    mutation.mutate({
      datum,
      ist_endbestand: values.ist_endbestand,
      zaehlung_json: zaehlungJson,
      differenz_begruendung: values.differenz_begruendung || undefined,
      differenz_buchungsart: values.differenz_buchungsart || undefined,
    })
  }

  function setSchein(wert: number, anzahl: number) {
    setScheine((prev) => ({ ...prev, [wert]: Math.max(0, anzahl) }))
  }

  function setMuenze(cent: number, anzahl: number) {
    setMuenzen((prev) => ({ ...prev, [cent]: Math.max(0, anzahl) }))
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || mutation.isPending) return
        if (gespeichert) onSuccess()
        else onClose()
      }}
    >
      <DialogContent
        className="sm:max-w-lg max-h-[90vh] p-0 gap-0 flex flex-col overflow-hidden"
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
      >

        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 gap-0">
          <DialogTitle className="mb-0.5">Tagesabschluss</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{datum.split('-').reverse().join('.')}</DialogDescription>
        </DialogHeader>

        {/* Erfolgs-Screen nach dem Buchen */}
        {gespeichert && (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 gap-4">
            <div className="text-4xl">✅</div>
            <p className="text-base font-semibold text-foreground">Tagesabschluss gebucht!</p>
            <p className="text-sm text-muted-foreground">{datum.split('-').reverse().join('.')}</p>
            <div className="flex gap-2 mt-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => downloadTagesabschlussPdf({ zeitraum: 'tag', wert: datum })
                  .catch((e: any) => toast.error('PDF konnte nicht geöffnet werden', { description: e?.message }))}
              >
                📄 PDF öffnen
              </Button>
            </div>
          </div>
        )}

        {/* Scrollbarer Inhalt */}
        <div className={`overflow-y-auto flex-1 px-6 ${gespeichert ? 'hidden' : ''}`}>
          {isLoading ? (
            <p className="text-muted-foreground text-sm pb-4">Lade Vorschau…</p>
          ) : vorschau ? (
            <form id="tagesabschluss-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5 pb-4">

              {/* Vorschau-Kacheln */}
              <div className="bg-muted/50 rounded-lg p-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="block text-xs text-muted-foreground mb-0.5">Anfangsbestand</span>
                  <span className="font-medium">{formatEuro(vorschau.anfangsbestand)}</span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground mb-0.5">Buchungen</span>
                  <span className="font-medium dark:text-foreground">{vorschau.kassenbewegungen_anzahl}</span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground mb-0.5">Einnahmen (Bar)</span>
                  <span className="font-medium text-green-600">{formatEuro(vorschau.einnahmen_bar)}</span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground mb-0.5">Ausgaben (Bar)</span>
                  <span className="font-medium text-red-600">{formatEuro(vorschau.ausgaben_bar)}</span>
                </div>
                <div className="col-span-2 pt-2 border-t border-border">
                  <span className="block text-xs text-muted-foreground mb-0.5">Soll-Endbestand</span>
                  <span className="text-lg font-bold">{formatEuro(vorschau.soll_endbestand)}</span>
                </div>
              </div>

              {/* Zählprotokoll */}
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-2">Zählprotokoll</h3>
                <div className="border border-border rounded-lg overflow-hidden text-sm">

                  {/* Spalten-Header */}
                  <div className="grid grid-cols-[1fr_72px_88px] px-3 py-1.5 bg-muted text-xs font-medium text-muted-foreground border-b border-border">
                    <span>Denomination</span>
                    <span className="text-right">Anzahl</span>
                    <span className="text-right">Betrag</span>
                  </div>

                  {/* Scheine */}
                  <div className="px-3 py-1 bg-muted/50 text-xs font-medium text-muted-foreground border-b border-border">
                    Scheine
                  </div>
                  <div className="divide-y divide-border">
                    {SCHEINE.map((wert) => {
                      const betrag = wert * (scheine[wert] || 0)
                      return (
                        <div key={wert} className="grid grid-cols-[1fr_72px_88px] items-center px-3 py-1.5 gap-2 dark:bg-card">
                          <span className="text-foreground">{wert},00 €</span>
                          <input
                            type="number"
                            min="0"
                            value={scheine[wert] || ''}
                            onChange={(e) => setSchein(wert, parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="border border-border rounded px-2 py-1 text-xs text-right w-full focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-input/30 dark:text-foreground"
                          />
                          <span className="text-right text-xs text-muted-foreground">
                            {betrag > 0 ? formatEuro(betrag) : '—'}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  {/* Münzen */}
                  <div className="px-3 py-1 bg-muted/50 text-xs font-medium text-muted-foreground border-y border-border">
                    Münzen
                  </div>
                  <div className="divide-y divide-border">
                    {MUENZEN_CENT.map((cent) => {
                      const betrag = (cent / 100) * (muenzen[cent] || 0)
                      return (
                        <div key={cent} className="grid grid-cols-[1fr_72px_88px] items-center px-3 py-1.5 gap-2 dark:bg-card">
                          <span className="text-foreground">{muenzLabel(cent)}</span>
                          <input
                            type="number"
                            min="0"
                            value={muenzen[cent] || ''}
                            onChange={(e) => setMuenze(cent, parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="border border-border rounded px-2 py-1 text-xs text-right w-full focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-input/30 dark:text-foreground"
                          />
                          <span className="text-right text-xs text-muted-foreground">
                            {betrag > 0 ? formatEuro(betrag) : '—'}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  {/* Gesamt-Zeile */}
                  <div className="grid grid-cols-[1fr_72px_88px] items-center px-3 py-2 gap-2 bg-muted/50 border-t border-border">
                    <span className="text-xs font-semibold text-muted-foreground col-span-2">Summe Zählung</span>
                    <span className={`text-right text-sm font-bold ${hatZaehlung ? 'text-blue-700' : 'text-muted-foreground/50'}`}>
                      {formatEuro(zaehlsumme)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ist-Endbestand */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Ist-Endbestand (gezählt) €
                  {hatZaehlung && (
                    <span className="ml-1.5 text-blue-500 dark:text-blue-400 font-normal">— aus Zählprotokoll übernommen</span>
                  )}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('ist_endbestand')}
                  placeholder="0,00"
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-input/30 dark:text-foreground"
                />
                {errors.ist_endbestand && (
                  <p className="text-red-500 text-xs mt-0.5">{errors.ist_endbestand.message}</p>
                )}
              </div>

              {/* Differenz */}
              {istEndbestandStr && (
                <div className={`rounded-lg p-3 text-sm ${hatDifferenz ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300'}`}>
                  <span className="font-medium">Differenz: {formatEuro(differenz)}</span>
                  {!hatDifferenz && <span className="ml-2 text-xs">✓ Kasse stimmt</span>}
                </div>
              )}

              {/* Begründung bei Differenz */}
              {hatDifferenz && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Buchungsart der Differenz</label>
                    <SelectFeld
                      {...register('differenz_buchungsart')}
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-input/30 dark:text-foreground"
                    >
                      <option value="">— wählen —</option>
                      <option value="Privatentnahme">Privatentnahme</option>
                      <option value="Aufwand">Aufwand</option>
                      <option value="Protokoll">Protokoll (Zählfehler)</option>
                    </SelectFeld>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Begründung</label>
                    <input
                      type="text"
                      {...register('differenz_begruendung')}
                      placeholder="Kurze Erläuterung…"
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-input/30 dark:text-foreground dark:placeholder:text-muted-foreground"
                    />
                  </div>
                </>
              )}

              {mutation.isError && (
                <p className="text-red-600 text-sm">{(mutation.error as Error).message}</p>
              )}
            </form>
          ) : (
            <p className="text-red-500 text-sm pb-4">Fehler beim Laden der Vorschau.</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 shrink-0 border-t border-border flex gap-3">
          {gespeichert ? (
            <Button
              size="lg"
              type="button"
              onClick={onSuccess}
              className="flex-1"
            >
              Fertig
            </Button>
          ) : vorschau ? (
            <>
              <Button
                variant="outline"
                size="lg"
                type="button"
                onClick={onClose}
                className="flex-1"
              >
                Abbrechen
              </Button>
              <Button
                size="lg"
                type="submit"
                form="tagesabschluss-form"
                loading={mutation.isPending}
                className="flex-1"
              >
                Abschluss buchen
              </Button>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
