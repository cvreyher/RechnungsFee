import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { getKontenAlle, createKonto, updateKonto, deleteKonto, getUnternehmen, getKontoDatevVorschlag, type Konto } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { InfoTooltip } from '../../components/InfoTooltip'
import { validiereIban, ladeOpenIbanDaten, OPEN_IBAN_BANK_FALLBACK, OPEN_IBAN_BIC_FALLBACK, openIbanBankdatenFehlgeschlagen, OPEN_IBAN_LAND_TOOLTIP } from '../../utils/iban'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'

const KONTOARTEN: Record<Konto['kontoart'], { label: string; cls: string }> = {
  bank:                  { label: 'Bankkonto',             cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' },
  zahlungsdienstleister: { label: 'Zahlungsdienstleister', cls: 'bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300' },
}

const KONTOTYPEN: Record<Konto['kontotyp'], string> = {
  geschaeftlich: 'Geschäftlich',
  mischkonto:    'Mischkonto',
  privat:        'Privat',
}

const schema = z.discriminatedUnion('kontoart', [
  z.object({
    kontoart:          z.literal('bank'),
    name:              z.string().min(1, 'Name erforderlich'),
    anbieter:          z.string().min(1, 'Bank erforderlich'),
    iban: z
      .string()
      .min(1, 'IBAN erforderlich')
      .transform((v) => v.replace(/\s/g, '').toUpperCase())
      .superRefine((v, ctx) => {
        const fehler = validiereIban(v)
        if (fehler) ctx.addIssue({ code: 'custom', message: fehler })
      }),
    bic:               z.string().optional().or(z.literal('')),
    kennung:           z.string().optional(),
    kontotyp:          z.enum(['geschaeftlich', 'mischkonto', 'privat']),
    ist_standard:      z.boolean(),
    datev_kontonummer: z.string().optional().or(z.literal('')),
    kontoinhaber:      z.string().max(70, 'Höchstens 70 Zeichen (Grenze des QR-Codes)').optional().or(z.literal('')),
  }),
  z.object({
    kontoart:          z.literal('zahlungsdienstleister'),
    name:              z.string().min(1, 'Name erforderlich'),
    anbieter:          z.string().min(1, 'Anbieter erforderlich'),
    iban:              z.string().optional(),
    bic:               z.string().optional(),
    kennung:           z.string().min(1, 'Kennung erforderlich (z.B. E-Mail-Adresse)'),
    kontotyp:          z.enum(['geschaeftlich', 'mischkonto', 'privat']),
    ist_standard:      z.boolean(),
    datev_kontonummer: z.string().optional().or(z.literal('')),
    kontoinhaber:      z.string().optional().or(z.literal('')),
  }),
])
type FormValues = z.infer<typeof schema>

function defaultValues(konto: Konto | null): FormValues {
  if (konto) return {
    kontoart:          konto.kontoart,
    name:              konto.name,
    anbieter:          konto.anbieter,
    iban:              konto.iban ?? '',
    bic:               konto.bic ?? '',
    kennung:           konto.kennung ?? '',
    kontotyp:          konto.kontotyp,
    ist_standard:      konto.ist_standard,
    datev_kontonummer: konto.datev_kontonummer ?? '',
    kontoinhaber:      konto.kontoinhaber ?? '',
  }
  return {
    kontoart: 'bank', name: '', anbieter: '', iban: '', bic: '',
    kennung: '', kontotyp: 'geschaeftlich', ist_standard: false,
    datev_kontonummer: '', kontoinhaber: '',
  }
}

function defaultValuesWithIban(iban: string): FormValues {
  return { kontoart: 'bank', name: '', anbieter: '', iban, bic: '',
    kennung: '', kontotyp: 'geschaeftlich', ist_standard: false, datev_kontonummer: '', kontoinhaber: '' }
}

function formatIban(iban: string) {
  return iban.replace(/(.{4})/g, '$1 ').trim()
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

function KontoModal({ konto, initialIban, onClose }: { konto: Konto | null; initialIban?: string; onClose: () => void }) {
  const qc = useQueryClient()
  const { register, handleSubmit, control, getValues, setValue, trigger, clearErrors, formState: { errors, dirtyFields } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: konto ? defaultValues(konto) : initialIban ? defaultValuesWithIban(initialIban) : defaultValues(null),
  })
  const kontoart = useWatch({ control, name: 'kontoart' })
  // Neues Konto: nächste freie DATEV-Nummer vorausfüllen, solange nichts Eigenes eingetragen ist
  const { data: datevVorschlag } = useQuery({
    queryKey: ['konto-datev-vorschlag', kontoart],
    queryFn: () => getKontoDatevVorschlag(kontoart),
    enabled: !konto,
  })
  useEffect(() => {
    if (!konto && datevVorschlag?.kontonummer && !dirtyFields.datev_kontonummer) {
      setValue('datev_kontonummer', datevVorschlag.kontonummer)
    }
  }, [konto, datevVorschlag, dirtyFields.datev_kontonummer, setValue])
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 10 })
  const standardInhaber = (unternehmen?.firmenname ?? '').trim()
    || [unternehmen?.vorname, unternehmen?.nachname].filter(Boolean).join(' ')
  const [bankFehler, setBankFehler] = useState<string | null>(null)
  const [bicFehler, setBicFehler] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: createKonto,
    onSuccess: (k) => { qc.invalidateQueries({ queryKey: ['konten'] }); toast.success(`Konto „${k.name}“ angelegt`); onClose() },
  })
  const update = useMutation({
    mutationFn: (data: FormValues) => updateKonto(konto!.id!, data),
    onSuccess: (k) => { qc.invalidateQueries({ queryKey: ['konten'] }); toast.success(`Konto „${k.name}“ gespeichert`); onClose() },
  })

  const mutation = konto ? update : create
  const serverFehler = (mutation.error as any)?.message ?? null

  function onSubmit(data: FormValues) {
    const payload = {
      ...data,
      bic:               data.bic               || undefined,
      kennung:           data.kennung           || undefined,
      iban:              data.iban              || undefined,
      datev_kontonummer: data.datev_kontonummer || undefined,
      // Issue #604: leer mitsenden, damit „zurück auf Standard“ beim Bearbeiten wirkt
      kontoinhaber:      data.kontoart === 'bank' ? (data.kontoinhaber ?? '').trim() : undefined,
    }
    if (konto) update.mutate(payload as FormValues)
    else create.mutate(payload as FormValues)
  }

  async function handleOpenIbanLookup() {
    const iban = getValues('iban')?.replace(/\s/g, '').toUpperCase()
    if (!iban) return

    setBankFehler(null)
    setBicFehler(null)

    try {
      const data = await ladeOpenIbanDaten(iban)
      if (data.valid) {
        const bic = data.bankData?.bic ?? ''
        const name = data.bankData?.name ?? ''
        if (!bic || !name) {
          const msg = openIbanBankdatenFehlgeschlagen(iban)
          setBankFehler(msg)
          setBicFehler(msg)
        }
        if (bic) setValue('bic', bic, { shouldDirty: true, shouldValidate: true })
        if (name) setValue('anbieter', name, { shouldDirty: true, shouldValidate: true })
        return
      }
    } catch {
      // bewusst still: lokale Validierung bleibt maßgeblich
    }

    setBankFehler(OPEN_IBAN_BANK_FALLBACK)
    setBicFehler(OPEN_IBAN_BIC_FALLBACK)
  }

  const inp = 'w-full border border-border dark:bg-input/30 dark:text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
  const err = (msg?: string) => msg ? <p className="text-xs text-red-500 mt-0.5">{msg}</p> : null

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-md p-0 gap-0 flex flex-col max-h-[90vh] overflow-hidden"
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="px-6 py-4 pr-12 border-b border-border">
          <DialogTitle>
            {konto ? 'Konto bearbeiten' : 'Neues Konto'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4 overflow-y-auto">

          {/* Kontoart */}
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Kontoart</label>
            <div className="flex gap-2">
              {(['bank', 'zahlungsdienstleister'] as const).map(art => (
                <label key={art} className="flex-1 cursor-pointer">
                  <input type="radio" value={art} {...register('kontoart')} className="sr-only" />
                  <span className={`block text-center text-sm py-2 rounded-lg border transition-colors ${
                    kontoart === art
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-border text-muted-foreground hover:bg-muted/50'
                  }`}>
                    {art === 'bank' ? '🏦 Bankkonto' : '💳 Zahlungsdienstleister'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-xs text-muted-foreground mb-0.5">Bezeichnung</label>
            <input {...register('name')} placeholder="z.B. Geschäftskonto Sparkasse" className={inp} />
            {err(errors.name?.message)}
          </div>

          {/* Anbieter */}
          <div>
            <label className="block text-xs text-muted-foreground mb-0.5">
              {kontoart === 'bank' ? 'Bank' : 'Anbieter'}
            </label>
            <input
              {...register('anbieter')}
              placeholder={kontoart === 'bank' ? 'z.B. Sparkasse München' : 'z.B. PayPal, Stripe'}
              className={inp}
            />
            {err(errors.anbieter?.message)}
          </div>

          {/* Bankfelder */}
          {kontoart === 'bank' && (
            <>
              {/* Issue #604: Kontoinhaber für QR-Code und E-Rechnung – zwischen Bank und IBAN wie im Onlinebanking */}
              <div>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
                  Kontoinhaber (optional)
                  <InfoTooltip text="So, wie der Name bei deiner Bank hinterlegt ist. Banken prüfen vor einer Überweisung, ob der Empfängername zum Konto passt. Ist dieses Konto die IBAN auf deinen Rechnungen, steht der Name im Überweisungs-QR-Code, im Zahlungsblock und in der E-Rechnung. Leer lassen: Firmenname bzw. dein Vor- und Nachname aus den Stammdaten." />
                </label>
                <input
                  {...register('kontoinhaber')}
                  placeholder={standardInhaber ? `Standard: ${standardInhaber}` : 'z.B. Max Mustermann'}
                  maxLength={70}
                  className={inp}
                />
                {err((errors as any).kontoinhaber?.message)}
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Nur nötig, wenn das Konto nicht auf deinen Firmennamen läuft, z. B. als Einzelunternehmer mit Konto auf deinen eigenen Namen.
                </p>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs text-muted-foreground mb-0.5">IBAN</label>
                  <input
                    {...register('iban', {
                      onChange: (e) => {
                        const el = e.target
                        const ns = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\s/g, '').length
                        const raw = el.value.replace(/\s/g, '').toUpperCase()
                        const formatted = raw.replace(/(.{4})/g, '$1 ').trimEnd()
                        setValue('iban', formatted)
                        if (raw.length > 0) {
                          trigger('iban')
                        } else {
                          clearErrors('iban')
                        }
                        setBankFehler(null)
                        setBicFehler(null)
                        setTimeout(() => {
                          let p = 0, c = 0
                          for (let i = 0; i <= formatted.length; i++) {
                            if (c === ns) { p = i; break }
                            if (formatted[i] !== ' ') c++
                          }
                          el.setSelectionRange(p, p)
                        }, 0)
                      },
                    })}
                    placeholder="DE89 3704 0044 ..."
                    className={inp}
                  />
                  {err((errors as any).iban?.message)}
                  {bankFehler && <p className="mt-1 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground inline-flex items-center gap-1">{bankFehler}{bankFehler.startsWith('Für IBANs') && <InfoTooltip text={OPEN_IBAN_LAND_TOOLTIP} />}</p>}
                </div>
            <div className="w-36">
                  <label className="block text-xs text-muted-foreground mb-0.5">BIC (optional)</label>
              <input {...register('bic')} placeholder="COBADEFF" className={inp} />
              {bicFehler && <p className="mt-1 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground inline-flex items-center gap-1">{bicFehler}{bicFehler.startsWith('Für IBANs') && <InfoTooltip text={OPEN_IBAN_LAND_TOOLTIP} />}</p>}
            </div>
          </div>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleOpenIbanLookup}
                className="w-full"
              >
                <span>↗</span>
                <span>Bankname und BIC aus IBAN per Web</span>
              </Button>
              <p className="text-xs text-muted-foreground text-center">Sendet deine IBAN an openiban.com (Fremdanbieter) zur Abfrage</p>
            </>
          )}

          {/* Kennung für Zahlungsdienstleister */}
          {kontoart === 'zahlungsdienstleister' && (
            <div>
              <label className="block text-xs text-muted-foreground mb-0.5">
                Kennung (E-Mail, Account-ID o.ä.)
              </label>
              <input {...register('kennung')} placeholder="z.B. meine@email.de" className={inp} />
              {err((errors as any).kennung?.message)}
            </div>
          )}

          {/* Kontotyp */}
          <div>
            <label className="block text-xs text-muted-foreground mb-0.5">Verwendung</label>
            <SelectFeld {...register('kontotyp')} className={inp}>
              <option value="geschaeftlich">Geschäftlich</option>
              <option value="mischkonto">Mischkonto (privat &amp; geschäftlich)</option>
              <option value="privat">Privat (nicht für Bank-Import verfügbar)</option>
            </SelectFeld>
          </div>

          {/* DATEV-Kontonummer */}
          <div>
            <label htmlFor="konto-datev" className="block text-xs text-muted-foreground mb-0.5">
              DATEV-Kontonummer
            </label>
            <input
              id="konto-datev"
              {...register('datev_kontonummer')}
              placeholder="z.B. 1200"
              maxLength={8}
              aria-describedby="konto-datev-hilfe"
              className={inp}
            />
            <p id="konto-datev-hilfe" className="text-[10px] text-muted-foreground mt-0.5">
              Unter dieser Nummer erscheint das Konto im DATEV-Export für dein Steuerbüro. Neue Konten bekommen
              automatisch die nächste freie Nummer. Nennt dir dein Steuerbüro eine andere, trag sie hier ein.
              Ohne Steuerbüro kannst du sie so lassen.
            </p>
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
            <input type="checkbox" {...register('ist_standard')} className="h-4 w-4 rounded border-border accent-blue-600" />
            Als Standard-Konto verwenden
          </label>

          {serverFehler && <p className="text-sm text-red-600 dark:text-red-400">{serverFehler}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" size="lg" onClick={onClose}>
              Abbrechen
            </Button>
            <Button type="submit" size="lg" loading={mutation.isPending}>
              Speichern
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Bestehender Zahlungsdienstleister ohne DATEV-Nummer: der Export bucht ihn sonst auf den
 *  globalen PayPal-Standard - in SKR04 ist das 1460, das Konto für Geldtransit. Ein Klick
 *  übernimmt die nächste freie Nummer, niemand muss den Kontenrahmen kennen. */
function DatevNummerVorschlag({ konto }: { konto: Konto }) {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['konto-datev-vorschlag', konto.kontoart, konto.id],
    queryFn: () => getKontoDatevVorschlag(konto.kontoart, konto.id),
  })
  const uebernehmen = useMutation({
    mutationFn: (nummer: string) => updateKonto(konto.id!, { datev_kontonummer: nummer }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['konten'] })
      qc.invalidateQueries({ queryKey: ['konto-datev-vorschlag'] })
    },
  })
  if (!data?.kontonummer) return null
  return (
    <div role="status" className="mt-2 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100 rounded-lg px-3 py-2">
      <p>
        Dieses Konto hat noch keine eigene DATEV-Nummer. Im DATEV-Export landen die Umsätze dann
        womöglich auf dem Konto für Geldtransit ({data.geldtransit}), wo sie sich mit Umbuchungen vermischen.
        Vorschlag: <strong>{data.kontonummer}</strong>.
      </p>
      <button
        type="button"
        onClick={() => uebernehmen.mutate(data.kontonummer!)}
        disabled={uebernehmen.isPending}
        className="mt-1.5 px-2.5 py-1 rounded-lg bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-50"
      >
        {data.kontonummer} übernehmen
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// KontenPage
// ---------------------------------------------------------------------------

export function KontenPage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const [modal, setModal] = useState<'neu' | Konto | null>(null)
  const [initialIban, setInitialIban] = useState<string | undefined>()
  const [zuLoeschen, setZuLoeschen] = useState<Konto | null>(null)
  const [loeschFehler, setLoeschFehler] = useState<string | null>(null)
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const iban = searchParams.get('iban')
    if (iban) { setInitialIban(iban); setModal('neu') }
  }, [])

  const { data: konten = [], isLoading } = useQuery({
    queryKey: ['konten'],
    queryFn: getKontenAlle,
  })

  const toggleAktiv = useMutation({
    mutationFn: (k: Konto) => updateKonto(k.id!, { aktiv: !k.aktiv }),
    onSuccess: (_d, k) => {
      qc.invalidateQueries({ queryKey: ['konten'] })
      toast.success(`Konto „${k.name}“ ${k.aktiv ? 'deaktiviert' : 'aktiviert'}`)
    },
    onError: (e: Error) => toast.error('Status des Kontos konnte nicht geändert werden', { description: e.message }),
  })

  const loeschen = useMutation({
    mutationFn: (id: number) => deleteKonto(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['konten'] })
      toast.success(zuLoeschen ? `Konto „${zuLoeschen.name}“ gelöscht` : 'Konto gelöscht')
      setZuLoeschen(null)
      setLoeschFehler(null)
    },
    onError: (e: any) => setLoeschFehler(e?.message ?? 'Löschen fehlgeschlagen'),
  })

  return (
    <div className={`w-full max-w-5xl ${mxAuto} px-6 pt-8 pb-6`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-5xl font-normal tracking-tight text-foreground">Bankkonten</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Bankkonten und Zahlungsdienstleister für den Bank-Import
          </p>
        </div>
        <Button
          size="lg"
          onClick={() => setModal('neu')}
        >
          + Neues Konto
        </Button>
      </div>

      {isLoading && <p className="text-muted-foreground text-sm">Lade…</p>}

      {!isLoading && konten.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">🏦</p>
          <p className="font-medium">Noch keine Konten hinterlegt</p>
          <p className="text-xs mt-1 opacity-70">
            Füge dein Geschäftskonto oder einen Zahlungsdienstleister hinzu.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {konten.map(k => (
          <div
            key={k.id}
            className={`bg-white dark:bg-card border rounded-xl px-5 py-4 flex items-start justify-between gap-4 transition-opacity ${
              k.aktiv
                ? 'border-border'
                : 'border-border opacity-50'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-foreground">{k.name}</span>
                {k.ist_standard && (
                  <span className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 px-2 py-0.5 rounded-full font-medium">
                    Standard
                  </span>
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${KONTOARTEN[k.kontoart].cls}`}>
                  {KONTOARTEN[k.kontoart].label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {KONTOTYPEN[k.kontotyp]}
                </span>
                {!k.aktiv && (
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                    Inaktiv
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">{k.anbieter}</p>
              {k.iban && (
                <p className="font-mono text-sm text-foreground mt-1">{formatIban(k.iban)}</p>
              )}
              {k.bic && <p className="text-xs text-muted-foreground mt-0.5">BIC: {k.bic}</p>}
              {k.kennung && (
                <p className="text-sm text-muted-foreground mt-1 font-mono">{k.kennung}</p>
              )}
              {k.datev_kontonummer && (
                <p className="text-xs text-muted-foreground mt-0.5">DATEV-Konto: {k.datev_kontonummer}</p>
              )}
              {!k.datev_kontonummer && k.aktiv && k.kontoart === 'zahlungsdienstleister' && <DatevNummerVorschlag konto={k} />}
            </div>
            <div className="flex items-center gap-1 shrink-0 pt-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setModal(k)}
                title="Bearbeiten"
                aria-label="Bearbeiten"
              >✏️</Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => toggleAktiv.mutate(k)}
                title={k.aktiv ? 'Deaktivieren' : 'Aktivieren'}
                aria-label={k.aktiv ? 'Deaktivieren' : 'Aktivieren'}
              >{k.aktiv ? '🔒' : '🔓'}</Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => { setZuLoeschen(k); setLoeschFehler(null) }}
                title="Löschen"
                aria-label="Löschen"
              >🗑️</Button>
            </div>
          </div>
        ))}
      </div>

      {/* Neu / Bearbeiten Modal */}
      {modal !== null && (
        <KontoModal
          konto={modal === 'neu' ? null : modal}
          initialIban={modal === 'neu' ? initialIban : undefined}
          onClose={() => { setModal(null); setInitialIban(undefined) }}
        />
      )}

      {/* Löschen-Bestätigung */}
      {zuLoeschen && (
        <Dialog open onOpenChange={(open) => { if (!open) setZuLoeschen(null) }}>
          <DialogContent
            className="sm:max-w-sm p-6 gap-0 block"
            showCloseButton={false}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <DialogTitle className="mb-2">Konto löschen?</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mb-1">
              <strong>{zuLoeschen.name}</strong> wird unwiderruflich gelöscht.
            </DialogDescription>
            <p className="text-xs text-muted-foreground mb-4">
              Konten mit verknüpften Transaktionen können nicht gelöscht werden – deaktiviere sie stattdessen.
            </p>
            {loeschFehler && <p className="text-sm text-red-600 dark:text-red-400 mb-3">{loeschFehler}</p>}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" size="lg" onClick={() => setZuLoeschen(null)}>
                Abbrechen
              </Button>
              <Button
                variant="destructive"
                size="lg"
                onClick={() => loeschen.mutate(zuLoeschen.id!)}
                disabled={loeschen.isPending}
              >{loeschen.isPending ? 'Löscht…' : 'Löschen'}</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
