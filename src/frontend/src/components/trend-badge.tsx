import type { ComponentProps, ReactNode } from 'react'
import { ArrowDownRight01Icon, ArrowUpRight01Icon, MinusSignIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { cn } from 'cn'
import { Badge } from '@/components/status-badge/components/ui/badge'

export type TrendTone = 'up' | 'down' | 'flat'

const VARIANTE = { up: 'success', down: 'destructive', flat: 'secondary' } as const
const TEXT = {
  up: 'text-badge-success',
  down: 'text-badge-destructive',
  flat: 'text-muted-foreground',
} as const
const ICON = { up: ArrowUpRight01Icon, down: ArrowDownRight01Icon, flat: MinusSignIcon } as const

type Props = Omit<ComponentProps<'span'>, 'children'> & {
  /** Ob die Veränderung gut (up) oder schlecht (down) ist – nicht das Vorzeichen der Zahl. */
  tone: TrendTone
  children: ReactNode
  showIcon?: boolean
  /** `plain` für Inline-Werte ohne Badge-Hintergrund */
  appearance?: 'badge' | 'plain'
  size?: 'sm' | 'default' | 'md'
}

/** Notra-TrendBadge: Veränderung einer Kennzahl in den Farben der Status-Badges. */
export function TrendBadge({ tone, children, showIcon = true, appearance = 'badge', size = 'default', className, ...props }: Props) {
  const icon = showIcon ? <HugeiconsIcon icon={ICON[tone]} strokeWidth={2} aria-hidden="true" /> : null
  if (appearance === 'plain') {
    return (
      <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium tabular-nums [&>svg]:size-3', TEXT[tone], className)} {...props}>
        {icon}
        {children}
      </span>
    )
  }
  return (
    <Badge shape="rounded" size={size} variant={VARIANTE[tone]} className={cn('tabular-nums', className)} {...props}>
      {icon}
      {children}
    </Badge>
  )
}
