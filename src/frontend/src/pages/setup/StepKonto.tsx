import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { InfoTooltip } from '../../components/InfoTooltip'
import { validiereIban, ladeOpenIbanDaten, OPEN_IBAN_BANK_FALLBACK, OPEN_IBAN_BIC_FALLBACK, openIbanBankdatenFehlgeschlagen, OPEN_IBAN_LAND_TOOLTIP } from '../../utils/iban'
import type { Konto } from '../../api/client'
import { Button } from '@/components/button/components/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SchrittFormular } from './SchrittFormular'

const schema = z.object({
  anbieter: z.string().min(1, 'Bank ist erforderlich'),
  iban: z
    .string()
    .min(1, 'IBAN ist erforderlich')
    .transform((v) => v.replace(/\s/g, '').toUpperCase())
    .superRefine((v, ctx) => {
      const fehler = validiereIban(v)
      if (fehler) ctx.addIssue({ code: 'custom', message: fehler })
    }),
  bic:      z.string().optional(),
})

type FormData = z.infer<typeof schema>

type Props = {
  onNext: (data: FormData) => void
  onBack: () => void
  defaultValues?: Partial<Konto>
}

const hinweisKlasse = 'inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground'

export function StepKonto({ onNext, onBack, defaultValues }: Props) {
  const { register, handleSubmit, setValue, getValues, trigger, clearErrors, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      anbieter: defaultValues?.anbieter ?? '',
      iban: defaultValues?.iban?.replace(/(.{4})/g, '$1 ').trimEnd() ?? '',
      bic: defaultValues?.bic ?? '',
    },
  })

  const [bankFehler, setBankFehler] = useState<string | null>(null)
  const [bicFehler, setBicFehler] = useState<string | null>(null)
  const [suche, setSuche] = useState(false)

  async function handleBankLookup() {
    const iban = getValues('iban')?.replace(/\s/g, '').toUpperCase()
    if (!iban) return

    setBankFehler(null)
    setBicFehler(null)
    setSuche(true)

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
      // bewusst still: die lokale Validierung bleibt maßgeblich
    } finally {
      setSuche(false)
    }

    setBankFehler(OPEN_IBAN_BANK_FALLBACK)
    setBicFehler(OPEN_IBAN_BIC_FALLBACK)
  }

  return (
    <SchrittFormular onSubmit={handleSubmit(onNext)} onBack={onBack}>
      <p className="text-sm text-foreground">
        Gib dein Geschäftskonto an. Du kannst später weitere Konten hinzufügen.
      </p>

      <Field data-invalid={!!errors.iban}>
        <FieldLabel htmlFor="setup-iban">IBAN <span className="text-destructive">*</span></FieldLabel>
        <div className="flex gap-2">
          <Input
            id="setup-iban"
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
            placeholder="DE89 3704 0044 0532 0130 00"
            className="font-mono"
            aria-invalid={!!errors.iban}
          />
          <Button type="button" variant="outline" className="shrink-0" loading={suche} onClick={handleBankLookup}>
            ↗ Bank & BIC abrufen
          </Button>
        </div>
        {errors.iban
          ? <FieldError errors={[errors.iban]} />
          : <FieldDescription>„Bank & BIC abrufen" sendet deine IBAN an openiban.com (Fremdanbieter).</FieldDescription>}
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field data-invalid={!!errors.anbieter}>
          <FieldLabel htmlFor="setup-bank">Bank <span className="text-destructive">*</span></FieldLabel>
          <Input id="setup-bank" {...register('anbieter')} placeholder="z.B. Sparkasse Berlin" aria-invalid={!!errors.anbieter} />
          <FieldError errors={[errors.anbieter]} />
          {bankFehler && <p className={hinweisKlasse}>{bankFehler}{bankFehler.startsWith('Für IBANs') && <InfoTooltip text={OPEN_IBAN_LAND_TOOLTIP} />}</p>}
        </Field>
        <Field>
          <FieldLabel htmlFor="setup-bic">BIC / SWIFT</FieldLabel>
          <Input id="setup-bic" {...register('bic')} placeholder="COBADEFFXXX" className="font-mono" />
          {bicFehler && <p className={hinweisKlasse}>{bicFehler}{bicFehler.startsWith('Für IBANs') && <InfoTooltip text={OPEN_IBAN_LAND_TOOLTIP} />}</p>}
        </Field>
      </div>
    </SchrittFormular>
  )
}
