import type { FormEventHandler, ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export const feldKlasse = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50'
export const labelKlasse = 'block text-sm font-medium text-foreground mb-1'
export const fehlerKlasse = 'text-red-500 text-xs mt-1'

type Props = {
  onSubmit: FormEventHandler<HTMLFormElement>
  onBack?: () => void
  zurueckText?: string
  weiterText?: ReactNode
  isLoading?: boolean
  children: ReactNode
}

/**
 * Gemeinsamer Rahmen aller Setup-Schritte: der Inhalt füllt die fest hohe Karte
 * (scrollt notfalls intern), die Navigation sitzt immer an derselben Stelle unten.
 */
export function SchrittFormular({ onSubmit, onBack, zurueckText = '← Zurück', weiterText = 'Weiter →', isLoading, children }: Props) {
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="-m-1 min-h-0 flex-1 space-y-5 overflow-y-auto p-1">
        {children}
      </div>
      <div className="flex shrink-0 items-center justify-between pt-5">
        {onBack ? (
          <Button type="button" variant="ghost" size="lg" onClick={onBack}>
            {zurueckText}
          </Button>
        ) : <span />}
        <Button type="submit" size="lg" className="px-4" disabled={isLoading}>
          {weiterText}
        </Button>
      </div>
    </form>
  )
}
