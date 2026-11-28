import { useState } from 'react'
import { Csv01Icon, MoreHorizontalIcon, Pdf01Icon, Xml01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { Button } from '@/components/button/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu/components/dropdown-menu'

type ExportFormat = 'pdf' | 'csv' | 'xml' | 'elster-csv'

const FORMATE: Record<ExportFormat, { label: string; icon: IconSvgElement }> = {
  pdf: { label: 'PDF', icon: Pdf01Icon },
  csv: { label: 'CSV', icon: Csv01Icon },
  xml: { label: 'ELSTER-XML', icon: Xml01Icon },
  'elster-csv': { label: 'ELSTER-CSV', icon: Csv01Icon },
}

interface ExportButtonsProps<F extends ExportFormat = ExportFormat> {
  onExport: (format: F) => void | Promise<void>
  formats?: F[]
  className?: string
}

/**
 * Einheitlicher Export (Issue #259): mehrere Formate als ⋯-Menü („Als PDF exportieren“ …),
 * ein einzelnes Format als Button mit Icon.
 */
export function ExportButtons<F extends ExportFormat = ExportFormat>({ onExport, formats = ['pdf', 'csv'] as F[], className }: ExportButtonsProps<F>) {
  const [laedt, setLaedt] = useState(false)

  async function handle(format: F) {
    setLaedt(true)
    try {
      await onExport(format)
    } finally {
      setLaedt(false)
    }
  }

  if (formats.length === 1) {
    const format = formats[0]
    return (
      <Button
        variant="outline"
        size="lg"
        type="button"
        className={className}
        onClick={() => handle(format)}
        loading={laedt}
        title={`Als ${FORMATE[format].label} exportieren`}
      >
        <HugeiconsIcon icon={FORMATE[format].icon} size={16} />
        {FORMATE[format].label}
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon-lg"
          type="button"
          className={className}
          loading={laedt}
          aria-label="Exportieren"
          title="Exportieren"
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} size={18} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-max">
        {formats.map((format) => (
          <DropdownMenuItem key={format} className="whitespace-nowrap" onSelect={() => handle(format)}>
            <HugeiconsIcon icon={FORMATE[format].icon} size={16} />
            Als {FORMATE[format].label} exportieren
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
