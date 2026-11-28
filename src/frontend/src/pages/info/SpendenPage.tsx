import { openUrl } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { Button } from '@/components/button/components/button'

const PAYPAL_URL = 'https://www.paypal.com/ncp/payment/UYJ73YNEZ3KHL'
const GITHUB_URL = 'https://github.com/nicolettas-muggelbude/RechnungsFee'
const IMPRESSUM_URL = 'https://rechnungsfee.app/impressum'
const DATENSCHUTZ_URL = 'https://rechnungsfee.app/datenschutz'

export function SpendenPage() {
  const mxAuto = useMxAuto()
  return (
    <div className={`max-w-2xl ${mxAuto} px-6 pt-8 pb-10 space-y-8`}>
      <div className="mb-8">
        <h1 className="text-5xl font-normal tracking-tight text-foreground">RechnungsFee unterstützen</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          RechnungsFee ist kostenlos, Open Source (AGPLv3) und wird in der Freizeit entwickelt.
          Jede Unterstützung hilft dabei, das Projekt weiterzuführen und neue Features umzusetzen.
        </p>
      </div>

      {/* Kosten */}
      <div className="bg-muted/50 border border-border rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Laufende Kosten</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-foreground">
              <span>GitHub (Hosting, Actions, Releases)</span>
              <span className="font-medium">kostenlos</span>
            </div>
            <div className="flex justify-between text-foreground">
              <span>Entwicklungszeit (Freizeit)</span>
              <span className="font-medium">unbezahlt</span>
            </div>
          </div>
        </div>
        <div className="border-t border-border pt-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Einmalige &amp; anlassbezogene Kosten</h2>
          <div className="space-y-2 text-sm text-foreground">
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[#4F46E5] shrink-0" style={{ fontSize: '1.25rem' }}>computer</span>
              <span>Infrastruktur – Hardware, Tools und Lizenzen für die Entwicklung</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[#4F46E5] shrink-0" style={{ fontSize: '1.25rem' }}>mic</span>
              <span>Raummiete für kostenfreie Vorträge und Workshops rund um RechnungsFee</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[#4F46E5] shrink-0" style={{ fontSize: '1.25rem' }}>checkroom</span>
              <span>Merchandise – Aufkleber, Shirts und Materialien für die Community</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[#4F46E5] shrink-0" style={{ fontSize: '1.25rem' }}>celebration</span>
              <span>Event-Teilnahmen – Anreise, Unterkunft und Standgebühren</span>
            </div>
          </div>
        </div>
      </div>

      {/* Spenden */}
      <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-6 space-y-5">
        <p className="text-foreground text-sm text-center">
          Wenn RechnungsFee dir Arbeit spart oder dich in deiner Selbstständigkeit unterstützt –
          freue ich mich über jede Spende, egal wie klein.
        </p>

        {/* PayPal */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => openUrl(PAYPAL_URL)}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#0070ba] hover:bg-[#005ea6] text-white font-semibold rounded-xl text-sm transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined leading-none" style={{ fontSize: '1.25rem' }}>favorite</span>
            <span>Via PayPal spenden</span>
          </button>
          <p className="text-xs text-muted-foreground">
            PayPal zieht Transaktionsgebühren ab (~1,5 % + 0,35 €)
          </p>
        </div>

        {/* Überweisung */}
        <div className="border-t border-blue-200 dark:border-blue-800 pt-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 text-center">
            Oder gebührenfrei per Banküberweisung
          </p>
          <div className="bg-white dark:bg-card rounded-lg p-4 space-y-1 text-sm font-mono">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground font-sans shrink-0">Kontoinhaber</span>
              <span className="text-foreground text-right">PC-Wittfoot UG</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground font-sans shrink-0">IBAN</span>
              <span className="text-foreground tracking-wider">DE43 2805 0100 0093 3624 57</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground font-sans shrink-0">BIC</span>
              <span className="text-foreground">SLZODE22XXX</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground font-sans shrink-0">Verwendungszweck</span>
              <span className="text-foreground">Spende RechnungsFee</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center pt-1">
          Spenden werden treuhänderisch von der <strong className="font-medium">PC-Wittfoot UG</strong> verwaltet
          (Spendenverwalter, nicht Entwickler).
          Die Entwicklung von RechnungsFee erfolgt durch die Community als Open-Source-Projekt.
        </p>
      </div>

      {/* Alternativ */}
      <div className="border border-border rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Andere Wege zu helfen</h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[#4F46E5] mt-0.5 shrink-0" style={{ fontSize: '1.25rem' }}>star</span>
            <span>
              Das Projekt auf{' '}
              <Button
                variant="link"
                onClick={() => openUrl(GITHUB_URL)}
                className="h-auto p-0 align-baseline"
              >
                GitHub mit einem Stern markieren
              </Button>{' '}
              – macht das Projekt sichtbarer
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[#4F46E5] mt-0.5 shrink-0" style={{ fontSize: '1.25rem' }}>bug_report</span>
            <span>Bugs melden und Feature-Wünsche als GitHub Issue eintragen</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[#4F46E5] mt-0.5 shrink-0" style={{ fontSize: '1.25rem' }}>campaign</span>
            <span>RechnungsFee anderen Freiberuflern und Kleinunternehmern empfehlen</span>
          </li>
        </ul>
      </div>

      <p className="text-xs text-muted-foreground text-center">
        Danke, dass du RechnungsFee nutzt. ♥
      </p>

      <div className="flex justify-center gap-4 text-xs text-muted-foreground">
        <Button variant="link" size="xs" onClick={() => openUrl(IMPRESSUM_URL)} className="h-auto p-0 text-muted-foreground hover:text-foreground">
          Impressum
        </Button>
        <span>·</span>
        <Button variant="link" size="xs" onClick={() => openUrl(DATENSCHUTZ_URL)} className="h-auto p-0 text-muted-foreground hover:text-foreground">
          Datenschutz
        </Button>
      </div>
    </div>
  )
}
