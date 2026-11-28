import type { ComponentProps, FormEventHandler, ReactNode } from 'react'
import { Button } from '@/components/button/components/button'
import { FieldGroup } from '@/components/ui/field'
import { SelectContent } from '@/components/select/components/select'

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
      <FieldGroup className="-m-1 min-h-0 flex-1 overflow-y-auto p-1" style={{ viewTransitionName: 'setup-schritt' }}>
        {children}
      </FieldGroup>
      <div className="flex shrink-0 items-center justify-between pt-5">
        {onBack ? (
          <Button type="button" variant="ghost" size="lg" onClick={onBack}>
            {zurueckText}
          </Button>
        ) : <span />}
        <Button type="submit" size="lg" className="px-4" loading={isLoading}>
          {weiterText}
        </Button>
      </div>
    </form>
  )
}

/** Das Dropdown wird in den <body> portiert und verlöre sonst das dunkle Setup-Theme. */
export function SetupSelectContent(props: ComponentProps<typeof SelectContent>) {
  return <SelectContent data-theme="dark" position="popper" {...props} />
}
