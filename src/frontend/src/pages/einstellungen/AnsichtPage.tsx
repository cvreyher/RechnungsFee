import {
  ArrowHorizontalIcon,
  CancelCircleIcon,
  ColorsIcon,
  ComputerIcon,
  MagicWand01Icon,
  Moon02Icon,
  Sun03Icon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { useAnsicht, useMxAuto, type AnsichtEinstellungen } from '../../hooks/useAnsicht'
import { TitleCard } from '@/components/card/components/title-card'
import { IconTabs, IconTabsList, IconTabsTrigger } from '@/components/icon-tabs/components/icon-tabs'

type Option<T extends string> = {
  wert: T
  titel: string
  icon: IconSvgElement
  beschreibung: string
  standard?: boolean
}

function Einstellung<T extends string>({
  titel,
  optionen,
  wert,
  onChange,
}: {
  titel: string
  optionen: Option<T>[]
  wert: T
  onChange: (wert: T) => void
}) {
  const aktiv = optionen.find((o) => o.wert === wert) ?? optionen[0]

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">{titel}</h2>
      <IconTabs value={wert} onValueChange={(v) => onChange(v as T)}>
        <IconTabsList value={wert} aria-label={titel}>
          {optionen.map((o) => (
            <IconTabsTrigger key={o.wert} value={o.wert} icon={<HugeiconsIcon icon={o.icon} size={16} />}>
              {o.titel}
            </IconTabsTrigger>
          ))}
        </IconTabsList>
      </IconTabs>
      <TitleCard
        heading={aktiv.titel}
        headingAs="p"
        icon={<HugeiconsIcon icon={aktiv.icon} />}
        action={aktiv.standard
          ? <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Standard</span>
          : null}
      >
        <p className="text-sm text-muted-foreground">{aktiv.beschreibung}</p>
      </TitleCard>
    </section>
  )
}

const FARBSCHEMA: Option<AnsichtEinstellungen['farbschema']>[] = [
  {
    wert: 'system',
    titel: 'System',
    icon: ComputerIcon,
    standard: true,
    beschreibung: 'Folgt automatisch der Hell/Dunkel-Einstellung des Betriebssystems – wechselt das System abends in den Dunkelmodus, macht RechnungsFee mit.',
  },
  {
    wert: 'hell',
    titel: 'Hell',
    icon: Sun03Icon,
    beschreibung: 'Immer helles Design, unabhängig von der Systemeinstellung.',
  },
  {
    wert: 'dunkel',
    titel: 'Dunkel',
    icon: Moon02Icon,
    beschreibung: 'Immer dunkles Design, unabhängig von der Systemeinstellung.',
  },
]

const AUSRICHTUNG: Option<AnsichtEinstellungen['ausrichtung']>[] = [
  {
    wert: 'zentriert',
    titel: 'Zentriert',
    icon: TextAlignCenterIcon,
    standard: true,
    beschreibung: 'Inhalt ist auf max. 1400 px begrenzt und auf breiten Bildschirmen zentriert.',
  },
  {
    wert: 'links',
    titel: 'Linksbündig',
    icon: TextAlignLeftIcon,
    beschreibung: 'Inhalt beginnt am linken Rand – nutzt die gesamte verfügbare Breite.',
  },
]

const MENUEFARBEN: Option<'aus' | 'an'>[] = [
  {
    wert: 'aus',
    titel: 'Aus',
    icon: CancelCircleIcon,
    standard: true,
    beschreibung: 'Die Menübereiche in der Seitenleiste sind einheitlich grau.',
  },
  {
    wert: 'an',
    titel: 'An',
    icon: ColorsIcon,
    beschreibung: 'Jeder Menübereich (Fakturierung, Buchhaltung, Auswertung, Stammdaten, Einstellungen) bekommt einen farbigen Rand zur schnelleren Orientierung.',
  },
]

const SPALTENBREITE: Option<AnsichtEinstellungen['splitter']>[] = [
  {
    wert: 'auto',
    titel: 'Automatisch',
    icon: MagicWand01Icon,
    standard: true,
    beschreibung: 'Beim Bearbeiten nimmt die Liste 1/3 der Breite ein, das Formular den Rest. Die Detailansicht hat eine feste Breite.',
  },
  {
    wert: 'manuell',
    titel: 'Manuell verschiebbar',
    icon: ArrowHorizontalIcon,
    beschreibung: 'Die Trennlinie zur Detailansicht und zum Formular lässt sich per Maus ziehen, ein Doppelklick setzt sie zurück. Die Breite wird pro Seite gespeichert.',
  },
]

export function AnsichtPage() {
  const { einstellungen, setEinstellungen } = useAnsicht()
  const mxAuto = useMxAuto()

  function set(patch: Partial<AnsichtEinstellungen>) {
    setEinstellungen({ ...einstellungen, ...patch })
  }

  return (
    <div className={`w-full max-w-5xl ${mxAuto} px-6 pt-8 pb-6 space-y-8`}>
      <div className="mb-8">
        <h1 className="text-5xl font-normal tracking-tight text-foreground">Ansicht</h1>
        <p className="mt-1 text-sm text-muted-foreground">Einstellungen werden sofort übernommen und pro Gerät gespeichert.</p>
      </div>

      <Einstellung
        titel="Farbschema"
        optionen={FARBSCHEMA}
        wert={einstellungen.farbschema}
        onChange={(farbschema) => set({ farbschema })}
      />

      <Einstellung
        titel="Inhaltsausrichtung"
        optionen={AUSRICHTUNG}
        wert={einstellungen.ausrichtung}
        onChange={(ausrichtung) => set({ ausrichtung })}
      />

      <Einstellung
        titel="Menü-Akzentfarben"
        optionen={MENUEFARBEN}
        wert={einstellungen.menueFarben ? 'an' : 'aus'}
        onChange={(w) => set({ menueFarben: w === 'an' })}
      />

      <Einstellung
        titel="Spaltenbreite (Listen mit Detail-Panel)"
        optionen={SPALTENBREITE}
        wert={einstellungen.splitter}
        onChange={(splitter) => set({ splitter })}
      />
    </div>
  )
}
