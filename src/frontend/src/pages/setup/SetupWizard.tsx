import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { createUnternehmen, createKonto, setKassenbestand, getSetupStatus, type Unternehmen, type Konto, type SetupStatus } from '../../api/client'
import { StepTaetigkeit } from './StepTaetigkeit'
import { StepBeruf } from './StepBeruf'
import { StepUnternehmen } from './StepUnternehmen'
import { StepKontakt } from './StepKontakt'
import { StepSteuern } from './StepSteuern'
import { StepKontenrahmen } from './StepKontenrahmen'
import { StepKonto } from './StepKonto'
import { StepKontotyp } from './StepKontotyp'
import { StepKassenbestand } from './StepKassenbestand'
import { FeeFinale } from './FeeFinale'
import { BackupZipWiederherstellen } from '../../components/BackupZipWiederherstellen'
import { AddSquareIcon, DatabaseRestoreIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { Button } from '@/components/button/components/button'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { FeeBackground } from '@/components/fee-background'
import { Stepper } from '@/components/stepper/components/stepper'

const STEPS = [
  { label: 'Tätigkeit', desc: 'Was machst du beruflich?' },
  { label: 'Beruf', desc: 'Berufsbezeichnung für deine Rechnungen' },
  { label: 'Meine Daten', desc: 'Name & Adresse' },
  { label: 'Kontakt', desc: 'E-Mail, Telefon & Steuernummer' },
  { label: 'Steuerliches', desc: 'Rechtsform & Umsatzsteuer' },
  { label: 'Kontenrahmen', desc: 'Grundlage deiner Buchhaltung' },
  { label: 'Bankkonto', desc: 'IBAN & Bank' },
  { label: 'Kontotyp', desc: 'Bezeichnung & Nutzung des Kontos' },
  { label: 'Kassenbestand', desc: 'Bargeld-Anfangsbestand' },
]

type Modus = 'wahl' | 'neu' | 'wiederherstellen'

// Gemeinsamer Name: die angeklickte Startkarte und die Zielkarte morphen ineinander
const KARTE = 'setup-karte'

type Uebergang = { art: 'karte' | 'schritt'; richtung: 'vor' | 'zurueck' }

function mitUebergang(update: () => void, { art, richtung }: Uebergang) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  const root = document.documentElement
  root.dataset.uebergang = art
  root.dataset.richtung = richtung
  document.startViewTransition(() => flushSync(update)).finished.finally(() => {
    delete root.dataset.uebergang
    delete root.dataset.richtung
  })
}

const bewegungReduziert = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Wartet, bis das Dashboard den Setup-Bildschirm ersetzt hat (höchstens 1,5 s). */
function warteAufDashboard() {
  return new Promise<void>((fertig) => {
    const start = performance.now()
    const pruefe = () => {
      if (!document.querySelector('[data-setup-wizard]') || performance.now() - start > 1500) fertig()
      else window.setTimeout(pruefe, 16)
    }
    pruefe()
  })
}

const STARTOPTIONEN: { modus: Modus; icon: IconSvgElement; titel: string; text: string }[] = [
  {
    modus: 'neu',
    icon: AddSquareIcon,
    titel: 'Neu einrichten',
    text: `In ${STEPS.length} Schritten zur Ersteinrichtung deiner RechnungsFee.`,
  },
  {
    modus: 'wiederherstellen',
    icon: DatabaseRestoreIcon,
    titel: 'Aus Backup wiederherstellen',
    text: 'Stelle deine RechnungsFee aus einem Daten-Backup wieder her.',
  },
]

export function SetupWizard() {
  const [modus, setModus] = useState<Modus>('wahl')
  const [herkunft, setHerkunft] = useState<Modus | null>(null)
  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState<Partial<Unternehmen>>({})
  const [berufsgruppe, setBerufsgruppe] = useState<string | null>(null)
  const [kontoData, setKontoData] = useState<Partial<Konto>>({})
  const [error, setError] = useState<string | null>(null)
  // Abschluss-Animation: Startposition des Header-Logos; Formular nach dem Ausblenden entfernen
  const [finale, setFinale] = useState<DOMRect | null>(null)
  const [inhaltWeg, setInhaltWeg] = useState(false)
  const logoRef = useRef<HTMLImageElement>(null)
  const statusRef = useRef<Promise<SetupStatus | null> | null>(null)
  const queryClient = useQueryClient()

  const navigate = useNavigate()

  const saveMutation = useMutation({
    mutationFn: async (betrag: string) => {
      await createUnternehmen({
        ...formData,
        land: 'DE',
        ist_kleinunternehmer: formData.ist_kleinunternehmer ?? false,
        bezieht_transferleistungen: formData.bezieht_transferleistungen ?? false,
        versteuerungsart: formData.versteuerungsart ?? 'ist',
        kontenrahmen: formData.kontenrahmen ?? 'SKR03',
        taetigkeitsart: formData.taetigkeitsart ?? 'freiberuflich',
        rechtsform: formData.rechtsform ?? 'Einzelunternehmer',
        // Bankdaten aus StepKonto übernehmen damit IBAN auf Rechnungen erscheint
        iban: kontoData.iban ?? '',
        bic: kontoData.bic ?? '',
        bank_name: kontoData.anbieter ?? '',
      } as Unternehmen)
      await createKonto({ kontoart: 'bank', ...kontoData, ist_standard: true } as Omit<Konto, 'id' | 'aktiv' | 'erstellt_am'>)
      const b = parseFloat(betrag)
      if (b > 0) await setKassenbestand(betrag)
    },
    onSuccess: () => {
      if (bewegungReduziert() || !logoRef.current) {
        queryClient.invalidateQueries({ queryKey: ['setup-status'] })
        navigate('/', { replace: true })
        return
      }
      // Status schon holen, aber erst bei der Landung in den Cache legen – sonst wäre das Setup sofort weg
      statusRef.current = getSetupStatus().catch(() => null)
      setFinale(logoRef.current.getBoundingClientRect())
      window.setTimeout(() => setInhaltWeg(true), 350)
    },
    onError: (err: Error) => setError(err.message),
  })

  const geheZuSchritt = (ziel: number, vorher?: () => void) => {
    if (ziel === step) return
    mitUebergang(() => {
      vorher?.()
      setStep(ziel)
    }, { art: 'schritt', richtung: ziel > step ? 'vor' : 'zurueck' })
  }

  const datenUebernehmen = (naechsterSchritt: number) => (data: Partial<Unternehmen>) =>
    geheZuSchritt(naechsterSchritt, () => setFormData((prev) => ({ ...prev, ...data })))

  const handleTaetigkeit = (data: Partial<Unternehmen>, gruppe: string | null) => {
    setBerufsgruppe(gruppe)
    datenUebernehmen(1)(data)
  }

  const kontoUebernehmen = (naechsterSchritt: number) => (data: Partial<Konto>) => {
    geheZuSchritt(naechsterSchritt, () => setKontoData((prev) => ({ ...prev, ...data })))
  }

  const oeffne = (ziel: Modus) => {
    flushSync(() => setHerkunft(ziel))
    mitUebergang(() => setModus(ziel), { art: 'karte', richtung: 'vor' })
  }

  const zurueckZurAuswahl = () => mitUebergang(() => setModus('wahl'), { art: 'karte', richtung: 'zurueck' })

  const landen = async () => {
    const status = await statusRef.current
    const umschalten = () => {
      if (status) queryClient.setQueryData(['setup-status'], status)
      else queryClient.invalidateQueries({ queryKey: ['setup-status'] })
      navigate('/', { replace: true })
    }
    if (!document.startViewTransition) {
      umschalten()
      return
    }
    const root = document.documentElement
    root.dataset.uebergang = 'landung'
    document.startViewTransition(async () => {
      umschalten()
      await warteAufDashboard()
    }).finished.finally(() => {
      delete root.dataset.uebergang
    })
  }

  const handleKassenbestand = (betrag: string) => {
    setError(null)
    saveMutation.mutate(betrag)
  }

  return (
    // Sternenhimmel: Setup-Bildschirm immer im dunklen Theme, unabhängig von der Ansicht-Einstellung
    <div data-setup-wizard data-theme="dark" className="h-screen overflow-y-auto bg-black text-foreground [color-scheme:dark]">
      <FeeBackground warp={!!finale} />
      {finale && <FeeFinale von={finale} onLandung={landen} />}
      <div className="relative z-10 min-h-full flex items-center justify-center p-4">
      <div className={`w-full ${modus === 'wahl' ? 'max-w-2xl' : modus === 'neu' ? 'max-w-3xl' : 'max-w-lg'}`}>
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2.5">
            <img ref={logoRef} src="/logo.svg" alt="RechnungsFee" className={`w-10 h-10 shrink-0 ${finale ? 'opacity-0' : ''}`} />
            <h1 className={`text-3xl font-bold leading-tight transition-opacity duration-300 ease-out ${finale ? 'opacity-0' : ''}`}><span className="text-foreground">Rechnungs</span><span className="text-[#4F46E5]">Fee</span></h1>
          </div>
          <p className={`text-muted-foreground mt-1 transition-opacity duration-300 ease-out ${finale ? 'opacity-0' : ''}`}>
            {modus === 'wahl'
              ? 'Willkommen – wie möchtest du starten?'
              : modus === 'wiederherstellen'
                ? 'Backup'
                : `Einrichtung in ${STEPS.length} Schritten`}
          </p>
        </div>

        {modus === 'wahl' && (
          <div className="grid gap-4 sm:grid-cols-2">
            {STARTOPTIONEN.map((o) => (
              <button
                key={o.modus}
                type="button"
                onClick={() => oeffne(o.modus)}
                style={{ viewTransitionName: herkunft === o.modus ? KARTE : undefined }}
                className="h-full cursor-pointer rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <TitleCard
                  className="h-full transition-shadow hover:shadow-md"
                  heading={o.titel}
                  headingAs="h2"
                  icon={<HugeiconsIcon icon={o.icon} />}
                  contentClassName="px-4 py-4"
                >
                  <p className="text-sm text-muted-foreground">{o.text}</p>
                </TitleCard>
              </button>
            ))}
          </div>
        )}

        {modus === 'wiederherstellen' && (
          <div className="space-y-4">
            <div style={{ viewTransitionName: KARTE }}>
              <BackupZipWiederherstellen />
            </div>
            <div className="flex justify-center">
              <Button type="button" variant="ghost" className="text-muted-foreground" onClick={zurueckZurAuswahl}>
                ← Zurück zur Auswahl
              </Button>
            </div>
          </div>
        )}

        {modus === 'neu' && !inhaltWeg && (
          <div className={`transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${finale ? 'pointer-events-none translate-y-2 scale-[0.98] opacity-0' : ''}`}>
            {/* Fortschrittsanzeige */}
            <Stepper
              className="mb-8"
              aria-label="Fortschritt"
              steps={STEPS.map((s) => ({ id: s.label, title: s.label, description: s.desc }))}
              value={step}
              onValueChange={(ziel) => geheZuSchritt(ziel)}
              loading={saveMutation.isPending}
            />

            {/* Formular-Card */}
            <div style={{ viewTransitionName: KARTE }}>
              <InstrumentModule
                variant="panel"
                eyebrow={STEPS[step].label}
                description={STEPS[step].desc}
                readout={`Schritt ${step + 1} von ${STEPS.length}`}
                bodyClassName="h-[32rem]"
              >
                {error && (
                  <div className="mb-4 shrink-0 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    ⚠️ {error}
                  </div>
                )}

                {step === 0 && <StepTaetigkeit onNext={handleTaetigkeit} onBack={zurueckZurAuswahl} defaultValues={formData} berufsgruppe={berufsgruppe} />}
                {step === 1 && <StepBeruf onNext={datenUebernehmen(2)} onBack={() => geheZuSchritt(0)} defaultValues={formData} berufsgruppe={berufsgruppe} />}
                {step === 2 && <StepUnternehmen onNext={datenUebernehmen(3)} onBack={() => geheZuSchritt(1)} defaultValues={formData} />}
                {step === 3 && <StepKontakt onNext={datenUebernehmen(4)} onBack={() => geheZuSchritt(2)} defaultValues={formData} />}
                {step === 4 && <StepSteuern onNext={datenUebernehmen(5)} onBack={() => geheZuSchritt(3)} defaultValues={formData} />}
                {step === 5 && <StepKontenrahmen onNext={datenUebernehmen(6)} onBack={() => geheZuSchritt(4)} defaultValues={formData} />}
                {step === 6 && <StepKonto onNext={kontoUebernehmen(7)} onBack={() => geheZuSchritt(5)} defaultValues={kontoData} />}
                {step === 7 && <StepKontotyp onNext={kontoUebernehmen(8)} onBack={() => geheZuSchritt(6)} defaultValues={kontoData} />}
                {step === 8 && <StepKassenbestand onNext={handleKassenbestand} onBack={() => geheZuSchritt(7)} isLoading={saveMutation.isPending} />}
              </InstrumentModule>
            </div>

            <p className="text-center text-xs text-muted-foreground mt-6">
              Du kannst alle Angaben später unter Einstellungen ändern.
            </p>
          </div>
        )}
      </div>
    </div>
  </div>
  )
}
