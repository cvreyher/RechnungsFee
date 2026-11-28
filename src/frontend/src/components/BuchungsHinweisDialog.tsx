// Hinweis nach dem Buchen (Issue #497: freie ig. Lieferung ab dem Stichtag).
// React-Modal statt window.alert(): native Dialoge erscheinen in Tauri/WebView nicht
// zuverlaessig (vgl. Issue #156, #158). Reiner Hinweis, die Buchung ist bereits gespeichert.

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/dialog/components/dialog'
import { Button } from '@/components/button/components/button'

interface Props {
  text: string
  onClose: () => void
}

export function BuchungsHinweisDialog({ text, onClose }: Props) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="karte sm:max-w-md p-6 gap-0 block" showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}>
        <div className="flex items-start gap-3 mb-4">
          <span className="text-2xl shrink-0">⚠️</span>
          <div>
            <DialogTitle className="mb-1">Buchung gespeichert – bitte prüfen</DialogTitle>
            <DialogDescription className="text-sm text-slate-600 dark:text-slate-300">{text}</DialogDescription>
          </div>
        </div>
        <div className="flex justify-end">
          <Button size="lg" onClick={onClose} autoFocus>
            OK
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
