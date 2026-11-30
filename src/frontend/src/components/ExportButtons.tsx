import { useState } from 'react'
import { Button } from '@/components/button/components/button'
import { ButtonGroup } from '@/components/ui/button-group'

type ExportFormat = 'pdf' | 'csv' | 'xml' | 'elster-csv'

const LABEL: Record<ExportFormat, string> = { pdf: 'PDF', csv: 'CSV', xml: 'ELSTER-XML', 'elster-csv': 'ELSTER-CSV' }

interface ExportButtonsProps<F extends ExportFormat = ExportFormat> {
  onExport: (format: F) => void | Promise<void>
  formats?: F[]
  className?: string
}

/** Einheitlicher Export-Button (Pillenbutton), z. B. "📄 PDF | CSV". Issue #259. */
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

  return (
    <ButtonGroup className={className}>
      {formats.map((format) => (
        <Button key={format} variant="outline" size="lg"
          type="button"
          onClick={() => handle(format)}
          disabled={laedt}
          title={`Als ${LABEL[format]} exportieren`}
        >
          {format === 'pdf' ? `${laedt ? '⏳' : '📄'} ` : ''}{LABEL[format]}
        </Button>
      ))}
    </ButtonGroup>
  )
}
