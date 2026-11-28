import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EuerZeileSelect } from './EuerZeileSelect'
import {
  createKategorie, getUnternehmen,
  type Kategorie, type KategorieCreate,
} from '../api/client'
import { SelectFeld } from '@/components/SelectFeld'
import { Dialog, DialogContent, DialogTitle } from '@/components/dialog/components/dialog'
import { Button } from '@/components/button/components/button'

const LEER: KategorieCreate = {
  name: '', kontenart: 'Aufwand', konto_skr03: '', konto_skr04: '',
  euer_zeile: undefined, eks_kategorie: '', vorsteuer_prozent: 100, ust_satz_standard: 19,
  beschreibung: '',
}

interface Props {
  onSave: (neuKategorie: Kategorie) => void
  onClose: () => void
  /** Wenn true: SKR03 + SKR04 sind Pflichtfelder (z.B. im Rechnungseingang-Kontext) */
  kontenPflicht?: boolean
}

function pflichtCls(wert: string, aktiv: boolean) {
  if (!aktiv) return 'border-slate-300 dark:border-slate-600'
  return wert.trim() ? 'border-slate-300 dark:border-slate-600' : 'border-red-400 dark:border-red-500'
}

export function KategorieErstellenModal({ onSave, onClose, kontenPflicht = false }: Props) {
  const [form, setForm] = useState<KategorieCreate>(LEER)
  const [err, setErr] = useState('')
  const qc = useQueryClient()

  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 10 })
  const hatEks = !!(unternehmen?.jobcenter_name || unternehmen?.bg_nummer)

  const mut = useMutation({
    mutationFn: createKategorie,
    onSuccess: (neu) => {
      qc.invalidateQueries({ queryKey: ['kategorien'] })
      toast.success(`Kategorie „${neu.name}“ angelegt`)
      onSave(neu)
    },
    onError: (e: Error) => setErr(e.message),
  })

  const set = (k: keyof KategorieCreate, v: string | number | undefined) =>
    setForm(f => ({ ...f, [k]: v }))

  const kannSpeichern =
    !!form.name &&
    (!kontenPflicht || (!!form.konto_skr03?.trim() && !!form.konto_skr04?.trim())) &&
    (!hatEks || !!form.eks_kategorie?.trim())

  const inputCls = 'mt-1 w-full rounded-lg px-3 py-2 text-sm dark:bg-slate-700 dark:text-slate-100'
  const label = (text: string, pflicht: boolean) => (
    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
      {text} {pflicht && <span className="text-red-500">*</span>}
    </label>
  )

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-lg p-6 gap-0 block space-y-4 max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogTitle className="pr-8">Neue Kategorie anlegen</DialogTitle>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            {label('Bezeichnung', true)}
            <input
              autoFocus
              className={`${inputCls} border ${pflichtCls(form.name, true)}`}
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="z.B. Fachzeitschriften"
            />
          </div>

          <div>
            {label('Kontenart', true)}
            <SelectFeld
              className={`${inputCls} border border-slate-300 dark:border-slate-600`}
              value={form.kontenart}
              onChange={e => set('kontenart', e.target.value)}
            >
              <option>Aufwand</option>
              <option>Erlös</option>
              <option>Anlage</option>
              <option>Privat</option>
              <option value="Neutral">Neutral (durchlaufend)</option>
            </SelectFeld>
          </div>

          <div>
            {label('USt-Satz Standard', false)}
            <SelectFeld
              className={`${inputCls} border border-slate-300 dark:border-slate-600`}
              value={form.ust_satz_standard}
              onChange={e => set('ust_satz_standard', Number(e.target.value))}
            >
              <option value={0}>0 % (§19 / steuerfrei)</option>
              <option value={7}>7 %</option>
              <option value={19}>19 %</option>
            </SelectFeld>
          </div>

          <div>
            {label('SKR03-Konto', kontenPflicht)}
            <input
              className={`${inputCls} border font-mono ${pflichtCls(form.konto_skr03 ?? '', kontenPflicht)}`}
              value={form.konto_skr03 ?? ''}
              onChange={e => set('konto_skr03', e.target.value)}
              placeholder="z.B. 4945"
              maxLength={10}
            />
          </div>

          <div>
            {label('SKR04-Konto', kontenPflicht)}
            <input
              className={`${inputCls} border font-mono ${pflichtCls(form.konto_skr04 ?? '', kontenPflicht)}`}
              value={form.konto_skr04 ?? ''}
              onChange={e => set('konto_skr04', e.target.value)}
              placeholder="z.B. 6821"
              maxLength={10}
            />
          </div>

          <div>
            {label('EÜR-Zeile', false)}
            <EuerZeileSelect
              className={`${inputCls} border border-slate-300 dark:border-slate-600`}
              value={form.euer_zeile}
              onChange={v => set('euer_zeile', v ?? undefined)}
            />
          </div>

          {hatEks && (
            <div>
              {label('EKS-Feld', true)}
              <input
                className={`${inputCls} border font-mono ${pflichtCls(form.eks_kategorie ?? '', true)}`}
                value={form.eks_kategorie ?? ''}
                onChange={e => set('eks_kategorie', e.target.value)}
                placeholder="z.B. B13"
              />
            </div>
          )}

          <div>
            {label('Vorsteuer %', false)}
            <input
              type="number"
              min={0} max={100}
              className={`${inputCls} border border-slate-300 dark:border-slate-600`}
              value={form.vorsteuer_prozent ?? 100}
              onChange={e => set('vorsteuer_prozent', Number(e.target.value))}
            />
          </div>

          <div className="col-span-2">
            {label('Verwendungsbeispiele', false)}
            <textarea
              rows={2}
              className={`${inputCls} border border-slate-300 dark:border-slate-600 resize-none`}
              value={form.beschreibung ?? ''}
              onChange={e => set('beschreibung', e.target.value)}
              placeholder="z. B. was gehört in diese Kategorie, was nicht …"
            />
          </div>
        </div>

        {err && <p className="text-xs text-red-500">{err}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="lg"
            type="button"
            onClick={onClose}
          >
            Abbrechen
          </Button>
          <Button
            size="lg"
            type="button"
            disabled={!kannSpeichern}
            loading={mut.isPending}
            onClick={(e) => { e.stopPropagation(); mut.mutate(form) }}
          >
            Anlegen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
