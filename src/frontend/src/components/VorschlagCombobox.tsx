import { useId, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { TextIcon } from '@hugeicons/core-free-icons'
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/button/components/button'
import {
  COMBOBOX_EMPTY_CLASS_NAME,
  COMBOBOX_FOOTER_CLASS_NAME,
  COMBOBOX_INPUT_CLASS_NAME,
  COMBOBOX_ITEM_CLASS_NAME,
  COMBOBOX_POPOVER_CLASS_NAME,
} from '@/components/combobox/constants/combobox'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'

const MAX_TREFFER = 50

/**
 * Freitextfeld mit Vorschlagsliste (Notra-Combobox): bekannte Werte auswählen
 * oder einen neuen Wert eintippen. Die Liste öffnet sich beim Fokus bzw. über den Pfeil.
 */
export function VorschlagCombobox({
  id,
  value,
  onChange,
  vorschlaege,
  placeholder = 'Auswählen oder neu eingeben…',
  'aria-label': ariaLabel,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  vorschlaege: string[]
  placeholder?: string
  'aria-label'?: string
}) {
  const [offen, setOffen] = useState(false)
  const [highlightIdx, setHighlightIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const q = value.trim().toLowerCase()
  const alleTreffer = vorschlaege.filter((v) => v.toLowerCase().includes(q))
  const treffer = alleTreffer.slice(0, MAX_TREFFER)
  const exakt = vorschlaege.some((v) => v.toLowerCase() === q)

  function waehle(v: string) {
    onChange(v)
    setOffen(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!offen) {
      if (e.key === 'ArrowDown') {
        setOffen(true)
        setHighlightIdx(0)
        e.preventDefault()
      }
      return
    }
    if (e.key === 'ArrowDown') {
      setHighlightIdx((i) => Math.min(i + 1, treffer.length - 1))
      e.preventDefault()
    } else if (e.key === 'ArrowUp') {
      setHighlightIdx((i) => Math.max(i - 1, 0))
      e.preventDefault()
    } else if (e.key === 'Enter') {
      if (treffer[highlightIdx]) waehle(treffer[highlightIdx])
      e.preventDefault()
    } else if (e.key === 'Escape') {
      setOffen(false)
      e.stopPropagation()
    }
  }

  return (
    <Popover open={offen} onOpenChange={(o) => { if (!o) setOffen(false) }}>
      <PopoverAnchor asChild>
        <div className="relative">
          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-label={ariaLabel}
            aria-expanded={offen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={offen && treffer[highlightIdx] ? `${listId}-${highlightIdx}` : undefined}
            value={value}
            onChange={(e) => { onChange(e.target.value); setOffen(true); setHighlightIdx(0) }}
            onFocus={() => { if (vorschlaege.length > 0) setOffen(true) }}
            onBlur={() => setTimeout(() => setOffen(false), 150)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className={cn(COMBOBOX_INPUT_CLASS_NAME, 'pr-10')}
          />
          {vorschlaege.length > 0 && (
            <div className="absolute inset-y-0 right-1 flex items-center">
              <Button
                variant="ghost-muted"
                size="icon-sm"
                type="button"
                tabIndex={-1}
                onClick={() => { setOffen((o) => !o); inputRef.current?.focus() }}
                aria-label={offen ? 'Liste schließen' : 'Liste öffnen'}
              >
                <ChevronsUpDownIcon className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        id={listId}
        role="listbox"
        align="start"
        className={COMBOBOX_POPOVER_CLASS_NAME}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => { if (inputRef.current?.parentElement?.contains(e.target as Node)) e.preventDefault() }}
      >
        {treffer.length === 0 ? (
          <div className={COMBOBOX_EMPTY_CLASS_NAME}>
            <HugeiconsIcon icon={TextIcon} size={16} className="shrink-0" />
            <span>Neu: <span className="text-foreground">„{value.trim()}“</span> wird übernommen</span>
          </div>
        ) : (
          <>
            {treffer.map((v, idx) => (
              <button
                key={v}
                id={`${listId}-${idx}`}
                type="button"
                role="option"
                aria-selected={v.toLowerCase() === q}
                tabIndex={-1}
                data-highlighted={idx === highlightIdx ? '' : undefined}
                onMouseDown={() => waehle(v)}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={cn(COMBOBOX_ITEM_CLASS_NAME, 'pr-8')}
              >
                {v}
                {v.toLowerCase() === q && <CheckIcon className="absolute right-2.5 size-4 text-muted-foreground" />}
              </button>
            ))}
            {q && !exakt && (
              <div className={COMBOBOX_FOOTER_CLASS_NAME}>„{value.trim()}“ wird als neuer Wert übernommen</div>
            )}
            {alleTreffer.length > MAX_TREFFER && (
              <div className={COMBOBOX_FOOTER_CLASS_NAME}>Weitere Treffer – Suche verfeinern</div>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
