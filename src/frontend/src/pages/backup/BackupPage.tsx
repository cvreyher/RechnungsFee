import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { cn } from 'cn'
import { downloadBackup, getUnternehmen, updateUnternehmen, getBackupListe, wiederherstellenLokal, isTauri, getProfile } from '../../api/client'
import type { BackupEintrag, Unternehmen, UnternehmenEingabe } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { BackupZipWiederherstellen } from '../../components/BackupZipWiederherstellen'
import { GespeichertesPasswort } from '../../components/GespeichertesPasswort'
import { passwortPlatzhalter } from '../../utils/passwortPlatzhalter'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  ArrowReloadHorizontalIcon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  Database01Icon,
  DatabaseExportIcon,
  DatabaseRestoreIcon,
  Download04Icon,
  FolderOpenIcon,
  HardDriveIcon,
  InformationCircleIcon,
  ServerStack01Icon,
  Tick02Icon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons'
import { SegmentTabs, type SegmentTab } from '@/components/SegmentTabs'
import { Button } from '@/components/button/components/button'
import { TitleCard } from '@/components/card/components/title-card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import {
  MetricPanel,
  MetricPanelGrid,
  MetricPanelItem,
  MetricPanelLabel,
  MetricPanelValue,
} from '@/components/metric-panel/components/metric-panel'

type TabId = 'backup' | 'wiederherstellung'

// Datenpfad enthält seit dem Profilmanager eine zusätzliche profile/<Name>/-Ebene
// (siehe database/connection.py) - Name dynamisch aus der API statt hartkodiert
// "Standard", da nach einem Profilwechsel ein anderes Profil aktiv sein kann.
function useAktivesProfilPfad(): string {
  const { data } = useQuery({ queryKey: ['profile'], queryFn: getProfile, staleTime: 1000 * 60 })
  const aktiv = data?.profile.find((p) => p.aktiv)?.name ?? 'Standard'
  return `profile/${aktiv}/`
}

function istSystemlaufwerk(pfad: string): boolean {
  if (!pfad || pfad.startsWith('smb://')) return false
  const p = pfad.replace(/\\/g, '/').toLowerCase().replace(/\/+$/, '')
  if (p === 'c:' || p.startsWith('c:/')) return true
  if (p.startsWith('/')) {
    const erlaubt = ['/mnt/', '/media/', '/run/media/', '/volumes/']
    return !erlaubt.some(e => p.startsWith(e))
  }
  return false
}

// ---------------------------------------------------------------------------
// Layout-Helfer
// ---------------------------------------------------------------------------

const TABS: SegmentTab<TabId>[] = [
  { value: 'backup',            label: 'Backup',            icon: DatabaseExportIcon },
  { value: 'wiederherstellung', label: 'Wiederherstellung', icon: DatabaseRestoreIcon },
]

type HinweisTon = 'amber' | 'blue' | 'red' | 'emerald'

const HINWEIS_CLS: Record<HinweisTon, string> = {
  amber:   'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  blue:    'border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300',
  red:     'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
  emerald: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
}

const HINWEIS_ICON: Record<HinweisTon, typeof Alert02Icon> = {
  amber:   Alert02Icon,
  blue:    InformationCircleIcon,
  red:     Alert02Icon,
  emerald: CheckmarkCircle02Icon,
}

function Hinweis({ ton, children, className }: { ton: HinweisTon; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex gap-2 rounded-xl border px-3 py-2 text-xs', HINWEIS_CLS[ton], className)}>
      <HugeiconsIcon icon={HINWEIS_ICON[ton]} className="mt-px size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1.5">{children}</div>
    </div>
  )
}

function Abschnitt({ titel, beschreibung, aktion, children, className }: {
  titel: string
  beschreibung?: ReactNode
  aktion?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-foreground">{titel}</h3>
          {beschreibung && <p className="text-xs text-muted-foreground">{beschreibung}</p>}
        </div>
        {aktion}
      </div>
      {children}
    </section>
  )
}

function PfadListe({ eintraege }: { eintraege: { os: string; pfad: string }[] }) {
  return (
    <div className="space-y-1.5">
      {eintraege.map(({ os, pfad }) => (
        <div key={os} className="flex items-center gap-2 text-sm">
          <Badge variant="secondary" size="sm" shape="rounded" className="w-16 shrink-0 justify-center">{os}</Badge>
          <code className="min-w-0 break-all font-mono text-xs text-muted-foreground">{pfad}</code>
        </div>
      ))}
    </div>
  )
}

function PasswortInput({ sichtbar, onSichtbarChange, invalid, ...props }: React.ComponentProps<typeof Input> & {
  sichtbar: boolean
  onSichtbarChange: () => void
  invalid?: boolean
}) {
  return (
    <div className="relative">
      <Input {...props} type={sichtbar ? 'text' : 'password'} autoComplete="new-password"
        aria-invalid={invalid || undefined} className="h-9 pr-10" />
      <Button type="button" variant="ghost-muted" size="icon-xs" onClick={onSichtbarChange}
        aria-label={sichtbar ? 'Passwort verbergen' : 'Passwort anzeigen'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2">
        <HugeiconsIcon icon={sichtbar ? ViewOffIcon : ViewIcon} />
      </Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Backup-Tab
// ---------------------------------------------------------------------------

function ZielFeld({ label, optional, pfad, onPfadChange, lokalOk, onLokalOkChange, placeholder }: {
  label: string
  optional?: boolean
  pfad: string
  onPfadChange: (v: string) => void
  lokalOk: boolean
  onLokalOkChange: (v: boolean) => void
  placeholder: string
}) {
  async function waehlePfad() {
    if (!isTauri()) return
    try {
      const { open } = await import('@tauri-apps/plugin-dialog')
      const selected = await open({ directory: true, title: 'Backup-Zielordner wählen' })
      if (typeof selected === 'string' && selected) onPfadChange(selected)
    } catch { /* Im Browser nicht verfügbar */ }
  }

  return (
    <Field>
      <FieldLabel>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </FieldLabel>
      <div className="flex gap-2">
        <Input type="text" value={pfad} onChange={e => onPfadChange(e.target.value)}
          placeholder={placeholder} className="h-9 flex-1 font-mono text-xs" />
        {isTauri() && (
          <Button type="button" variant="outline" onClick={waehlePfad}>
            <HugeiconsIcon icon={FolderOpenIcon} />
            Ordner wählen
          </Button>
        )}
      </div>
      {istSystemlaufwerk(pfad) && (
        <Hinweis ton="amber">
          <p>
            Systemlaufwerk – wird beim Beenden übersprungen, außer du bestätigst unten bewusst, dass
            der Ordner trotzdem extern gesichert wird (z. B. automatisch per Sync-Client wie Dropbox,
            Google Drive oder Proton Drive). Prüfe dabei den Datenschutz des jeweiligen Anbieters –
            es handelt sich um GoBD-relevante Geschäftsdaten.
          </p>
          <label className="flex cursor-pointer items-start gap-2 font-medium">
            <Checkbox className="mt-px" checked={lokalOk} onCheckedChange={c => onLokalOkChange(c === true)} />
            <span>Dieser Ordner wird extern gesichert (z. B. per Sync-Client) – trotzdem verwenden</span>
          </label>
        </Hinweis>
      )}
    </Field>
  )
}

function ExterneBackupEinstellungen() {
  const { data, dataUpdatedAt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  // Formular neu aufbauen, sobald frische Daten ankommen (ersetzt das frühere setState-im-Effect)
  return <ExterneBackupFormular key={dataUpdatedAt} data={data} />
}

function ExterneBackupFormular({ data }: { data: Unternehmen | null | undefined }) {
  const queryClient = useQueryClient()

  const [pfad1, setPfad1] = useState<string>(data?.backup_extern_pfad_1 ?? '')
  const [pfad2, setPfad2] = useState<string>(data?.backup_extern_pfad_2 ?? '')
  const [pfad1LokalOk, setPfad1LokalOk] = useState(data?.backup_extern_pfad_1_lokal_ok ?? false)
  const [pfad2LokalOk, setPfad2LokalOk] = useState(data?.backup_extern_pfad_2_lokal_ok ?? false)
  // Security-Audit F6: Passwörter kommen nie zurück – Felder leer = unverändert
  const [passwort, setPasswort] = useState<string>('')
  const [zeigPasswort, setZeigPasswort] = useState(false)
  const [passwortEntfernen, setPasswortEntfernen] = useState(false)
  const [smbBenutzer, setSmbBenutzer] = useState<string>(data?.backup_smb_benutzer ?? '')
  const [smbPasswort, setSmbPasswort] = useState<string>('')
  const [zeigSmbPasswort, setZeigSmbPasswort] = useState(false)
  const [smbPasswortEntfernen, setSmbPasswortEntfernen] = useState(false)
  const [anzahl, setAnzahl] = useState<string>(String(data?.backup_extern_anzahl ?? 5))
  const [status, setStatus] = useState<'idle' | 'saving' | 'err'>('idle')

  const mutation = useMutation({
    mutationFn: (payload: UnternehmenEingabe) => updateUnternehmen(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unternehmen'] })
      setStatus('idle')
      toast.success('Backup-Einstellungen gespeichert')
    },
    onError: () => setStatus('err'),
  })

  const hatZiel = !!(pfad1 || pfad2)
  const hatSmb = pfad1.startsWith('smb://') || pfad2.startsWith('smb://')
  const passwortHinterlegt = !!data?.backup_extern_passwort_gesetzt && !passwortEntfernen
  const passwortFehlt = hatZiel && !passwort && !passwortHinterlegt
  const anzahlZahl = Number(anzahl)
  const anzahlUngueltig = !Number.isInteger(anzahlZahl) || anzahlZahl < 1 || anzahlZahl > 999
  const kannSpeichern = !passwortFehlt && !anzahlUngueltig && !!data && status !== 'saving'

  function speichern() {
    if (!kannSpeichern) return
    setStatus('saving')
    // Nur die Backup-Felder senden (früher ...data – das schickte die ganze GET-Antwort zurück)
    mutation.mutate({
      backup_extern_pfad_1: pfad1 || null, backup_extern_pfad_2: pfad2 || null,
      backup_extern_pfad_1_lokal_ok: pfad1LokalOk, backup_extern_pfad_2_lokal_ok: pfad2LokalOk,
      backup_extern_passwort: passwort || null,
      backup_extern_passwort_entfernen: passwortEntfernen && !passwort,
      backup_smb_benutzer: smbBenutzer || null,
      backup_smb_passwort: smbPasswort || null,
      backup_smb_passwort_entfernen: smbPasswortEntfernen && !smbPasswort,
      backup_extern_anzahl: anzahlZahl,
    })
  }

  return (
    <TitleCard
      heading="Automatisches Backup beim Beenden"
      headingAs="h2"
      icon={<HugeiconsIcon icon={ServerStack01Icon} />}
      action={<Badge variant="info" size="sm" shape="rounded">AES-256</Badge>}
      contentClassName="p-5 space-y-6"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {status === 'err' && <span className="text-sm text-red-600 dark:text-red-400">Fehler beim Speichern</span>}
          <Button type="button" onClick={speichern} disabled={!kannSpeichern} loading={status === 'saving'}>
            {status === 'saving' ? 'Wird gespeichert…' : 'Einstellungen speichern'}
          </Button>
        </div>
      }
    >
      <p className="text-sm text-muted-foreground">
        Beim Schließen der App auf NAS, USB oder Netzlaufwerk sichern – immer AES-256-verschlüsselt (DSGVO Art. 32).
      </p>

      <Abschnitt titel="Backup-Ziele" beschreibung="Lokaler Ordner, Netzlaufwerk oder smb://-Freigabe.">
        <ZielFeld label="Ziel 1" pfad={pfad1} onPfadChange={setPfad1}
          lokalOk={pfad1LokalOk} onLokalOkChange={setPfad1LokalOk}
          placeholder="z.B. /mnt/nas/backup, \\NAS\backup oder smb://server/freigabe/backup" />
        <ZielFeld label="Ziel 2" optional pfad={pfad2} onPfadChange={setPfad2}
          lokalOk={pfad2LokalOk} onLokalOkChange={setPfad2LokalOk}
          placeholder="z.B. /media/usb/backup" />
      </Abschnitt>

      <Abschnitt titel="Aufbewahrung">
        <Field>
          <FieldLabel htmlFor="backup-anzahl">Backups behalten</FieldLabel>
          <div className="flex items-center gap-3">
            <Input id="backup-anzahl" type="number" min={1} max={999} value={anzahl}
              onChange={e => setAnzahl(e.target.value)} aria-invalid={anzahlUngueltig || undefined}
              className="h-9 w-24 tabular-nums" />
            <span className="text-sm text-muted-foreground">je Ziel</span>
          </div>
          <FieldDescription className="text-xs">
            Nach jedem erfolgreichen Backup werden in jedem Zielordner nur die neuesten{' '}
            <span className="tabular-nums">{anzahlUngueltig ? 'N' : anzahlZahl}</span> RechnungsFee-Backups
            behalten, ältere werden gelöscht. Andere Dateien im Ordner bleiben unberührt.
            Die lokalen Backups im Programmordner sind fest auf die letzten 5 begrenzt.
          </FieldDescription>
          {anzahlUngueltig && <FieldError className="text-xs">Bitte eine Zahl zwischen 1 und 999 eingeben.</FieldError>}
        </Field>
      </Abschnitt>

      {/* SMB-Zugangsdaten – erscheinen nur wenn mindestens ein smb://-Pfad eingetragen ist */}
      {hatSmb && (
        <Abschnitt titel="SMB-Zugangsdaten"
          beschreibung="Wird nur für smb://-Pfade verwendet. Leer lassen wenn die Freigabe ohne Passwort erreichbar ist.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="smb-benutzer">Benutzername</FieldLabel>
              <Input id="smb-benutzer" type="text" value={smbBenutzer} onChange={e => setSmbBenutzer(e.target.value)}
                placeholder="z.B. backup-user" className="h-9" />
            </Field>
            <Field>
              <FieldLabel htmlFor="smb-passwort">Passwort</FieldLabel>
              <PasswortInput id="smb-passwort" value={smbPasswort}
                sichtbar={zeigSmbPasswort} onSichtbarChange={() => setZeigSmbPasswort(z => !z)}
                onChange={e => { setSmbPasswort(e.target.value); setSmbPasswortEntfernen(false) }}
                placeholder={passwortPlatzhalter(data?.backup_smb_passwort_gesetzt, smbPasswortEntfernen, 'SMB-Passwort')} />
              <GespeichertesPasswort gesetzt={data?.backup_smb_passwort_gesetzt} neuEingegeben={!!smbPasswort}
                entfernen={smbPasswortEntfernen} onEntfernenChange={setSmbPasswortEntfernen} />
            </Field>
          </div>
        </Abschnitt>
      )}

      <Abschnitt titel="Verschlüsselung" beschreibung="Dieses Passwort wird zur Wiederherstellung benötigt – sicher aufbewahren.">
        <Field data-invalid={passwortFehlt || undefined}>
          <FieldLabel htmlFor="backup-passwort">
            Verschlüsselungs-Passwort{hatZiel && <span className="text-red-500">*</span>}
          </FieldLabel>
          <PasswortInput id="backup-passwort" value={passwort} invalid={passwortFehlt}
            sichtbar={zeigPasswort} onSichtbarChange={() => setZeigPasswort(z => !z)}
            onChange={e => { setPasswort(e.target.value); setPasswortEntfernen(false) }}
            placeholder={passwortPlatzhalter(data?.backup_extern_passwort_gesetzt, passwortEntfernen,
              hatZiel ? 'Pflichtfeld – externes Backup ist immer verschlüsselt' : 'Wird benötigt sobald ein Ziel konfiguriert ist')} />
          <GespeichertesPasswort gesetzt={data?.backup_extern_passwort_gesetzt} neuEingegeben={!!passwort}
            entfernen={passwortEntfernen} onEntfernenChange={setPasswortEntfernen} />
          {passwortFehlt && (
            <FieldError className="text-xs">
              Externes Backup erfordert ein Passwort – Kundendaten müssen gemäß DSGVO Art. 32 verschlüsselt gespeichert werden.
            </FieldError>
          )}
          {passwort && (
            <FieldDescription className="text-xs">
              Datei wird als <code className="font-mono">.zip.enc</code> gespeichert.
            </FieldDescription>
          )}
        </Field>
      </Abschnitt>
    </TitleCard>
  )
}

const GESICHERT = [
  'Alle Journaleinträge und Tagesabschlüsse',
  'Rechnungen (Eingang & Ausgang) mit Zahlungen',
  'Kunden und Lieferanten',
  'Unternehmensdaten, Konten, Kategorien',
  'Nummernkreise und alle Einstellungen',
  'Hochgeladene Belege und Eingangsrechnungen (PDF, Scans)',
]

function BackupTab() {
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [erfolg, setErfolg] = useState<string | null>(null)
  const profilPfad = useAktivesProfilPfad()

  async function handleBackup() {
    setLaedt(true); setFehler(null); setErfolg(null)
    try {
      const name = await downloadBackup()
      if (name) setErfolg(`Backup gespeichert: ${name}`)
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Unbekannter Fehler')
    } finally {
      setLaedt(false)
    }
  }

  return (
    <div className="space-y-6">
      <TitleCard
        heading="Backup jetzt erstellen"
        headingAs="h2"
        icon={<HugeiconsIcon icon={Download04Icon} />}
        contentClassName="p-5 space-y-5"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Dateiname: <span className="font-mono text-foreground">RechnungsFee-Backup-JJJJ-MM-TT.zip</span>
            </p>
            <Button onClick={handleBackup} loading={laedt} disabled={laedt}>
              {!laedt && <HugeiconsIcon icon={Download04Icon} />}
              {laedt ? 'Wird erstellt…' : 'Backup herunterladen'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">ZIP-Archiv (Datenbank + Belege) herunterladen.</p>

        {fehler && <Hinweis ton="red">Fehler: {fehler}</Hinweis>}
        {erfolg && <Hinweis ton="emerald">{erfolg}</Hinweis>}

        <Hinweis ton="amber">
          Der Download ist <strong>unverschlüsselt</strong> – die ZIP-Datei enthält alle Kundendaten und Rechnungen im Klartext.
          Nur an sicheren, zugangsbeschränkten Orten aufbewahren.
        </Hinweis>

        <Abschnitt titel="Was wird gesichert?">
          <ul className="grid gap-x-4 gap-y-1.5 text-sm text-foreground sm:grid-cols-2">
            {GESICHERT.map(item => (
              <li key={item} className="flex items-start gap-2">
                <HugeiconsIcon icon={Tick02Icon} className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                {item}
              </li>
            ))}
          </ul>
        </Abschnitt>
      </TitleCard>

      <ExterneBackupEinstellungen />

      <TitleCard
        heading="Lokale automatische Backups"
        headingAs="h2"
        icon={<HugeiconsIcon icon={HardDriveIcon} />}
        contentClassName="p-5 space-y-4"
      >
        <p className="text-sm text-muted-foreground">
          Beim Beenden der App und vor Datenbankmigrationen wird automatisch ein lokales DB-Backup erstellt (max. 5 Kopien).
        </p>
        <PfadListe eintraege={[
          { os: 'Linux',   pfad: `~/.local/share/RechnungsFee/${profilPfad}backups/` },
          { os: 'Windows', pfad: `%APPDATA%\\RechnungsFee\\${profilPfad.replace(/\//g, '\\')}backups\\` },
          { os: 'macOS',   pfad: `~/Library/Application Support/RechnungsFee/${profilPfad}backups/` },
        ]} />
      </TitleCard>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('de-DE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
  } catch {
    return iso
  }
}

// ---------------------------------------------------------------------------
// Lokale Backup-Liste
// ---------------------------------------------------------------------------

function LokaleBackupListe({ onErfolg }: { onErfolg: () => void }) {
  const { data: liste, isLoading, error } = useQuery({
    queryKey: ['backup-liste'],
    queryFn: getBackupListe,
    refetchOnWindowFocus: false,
  })
  const [selected, setSelected] = useState<BackupEintrag | null>(null)

  async function wiederherstellen() {
    if (!selected) return
    // Fehler werfen → FunSlider zeigt den Fehlerzustand
    await wiederherstellenLokal(selected.dateiname)
    onErfolg()
  }

  function toggle(eintrag: BackupEintrag) {
    setSelected(s => (s?.dateiname === eintrag.dateiname ? null : eintrag))
  }

  if (error) {
    return <Hinweis ton="red">Fehler beim Laden der Backups</Hinweis>
  }

  const eintraege = liste ?? []
  const neuestes = eintraege.reduce<string | null>(
    (max, e) => (e.timestamp && (!max || e.timestamp > max) ? e.timestamp : max), null)
  const gesamt = eintraege.reduce((s, e) => s + e.groesse, 0)

  const spalten: TableColumn<BackupEintrag>[] = [
    {
      key: 'timestamp',
      header: 'Datum',
      sortable: true,
      sortValue: e => e.timestamp ?? '',
      verticalAlign: 'middle',
      cell: e => (
        <div className="min-w-0">
          <p className="truncate font-medium tabular-nums text-foreground">{formatTimestamp(e.timestamp)}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{e.dateiname}</p>
        </div>
      ),
    },
    {
      key: 'groesse',
      header: 'Größe',
      width: '110px',
      align: 'right',
      sortable: true,
      sortValue: e => e.groesse,
      verticalAlign: 'middle',
      collapsePriority: 1,
      cell: e => <span className="tabular-nums text-muted-foreground">{formatBytes(e.groesse)}</span>,
    },
    {
      key: 'aktion',
      header: '',
      width: '150px',
      align: 'right',
      verticalAlign: 'middle',
      cell: e => (
        <Button type="button" size="sm"
          variant={selected?.dateiname === e.dateiname ? 'secondary' : 'outline'}
          onClick={ev => { ev.stopPropagation(); toggle(e) }}>
          {selected?.dateiname === e.dateiname ? 'Ausgewählt' : 'Wiederherstellen'}
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {eintraege.length > 0 && (
        <MetricPanel>
          <div className="border-table-card-border bg-table-card shadow-table-card mt-0.5 overflow-hidden rounded-[14px] border">
            <MetricPanelGrid columns={3}>
              <MetricPanelItem>
                <MetricPanelLabel>Letztes Backup</MetricPanelLabel>
                <MetricPanelValue className="tabular-nums">{formatTimestamp(neuestes)}</MetricPanelValue>
              </MetricPanelItem>
              <MetricPanelItem>
                <MetricPanelLabel>Anzahl</MetricPanelLabel>
                <MetricPanelValue className="tabular-nums">{eintraege.length}</MetricPanelValue>
              </MetricPanelItem>
              <MetricPanelItem>
                <MetricPanelLabel>Gesamtgröße</MetricPanelLabel>
                <MetricPanelValue className="tabular-nums">{formatBytes(gesamt)}</MetricPanelValue>
              </MetricPanelItem>
            </MetricPanelGrid>
          </div>
        </MetricPanel>
      )}

      <DataTable<BackupEintrag>
        data={eintraege}
        columns={spalten}
        getRowId={e => e.dateiname}
        rowSizing="content"
        autoHeight
        height={240}
        loading={isLoading}
        defaultSort={{ key: 'timestamp', direction: 'desc' }}
        onRowClick={toggle}
        rowKeyboardActivation={false}
        getRowClassName={e => cn(selected?.dateiname === e.dateiname && 'bg-muted hover:bg-muted')}
        emptyState={
          <p className="p-8 text-center text-sm text-muted-foreground">
            Noch keine lokalen Backups vorhanden. Backups werden automatisch beim Beenden der App erstellt.
          </p>
        }
      />

      {selected && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                Backup vom <span className="tabular-nums">{formatTimestamp(selected.timestamp)}</span> wiederherstellen?
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Nur die Datenbank wird wiederhergestellt – hochgeladene Belege bleiben unverändert.
                Die aktuellen Daten werden vor der Wiederherstellung automatisch gesichert.
              </p>
            </div>
            <Button type="button" variant="ghost-muted" size="sm" onClick={() => setSelected(null)}>
              Abbrechen
            </Button>
          </div>
          <FunSlider
            key={selected.dateiname}
            className="w-full"
            label="Zum Wiederherstellen schieben"
            hint="Bis zum Ende schieben oder Enter drücken"
            pendingLabel="Wird vorbereitet…"
            successLabel="Bereit"
            errorLabel="Wiederherstellung fehlgeschlagen"
            onConfirm={wiederherstellen}
          />
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Wiederherstellung-Tab
// ---------------------------------------------------------------------------

function WiederherstellungTab() {
  const [status, setStatus] = useState<'idle' | 'uploading' | 'bereit' | 'err'>('idle')
  const profilPfad = useAktivesProfilPfad()

  async function neustart() {
    if (isTauri()) {
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await relaunch()
    }
  }

  const neustartBereit = status === 'bereit'

  return (
    <div className="space-y-6">
      <TitleCard
        heading="Lokales Backup wiederherstellen"
        headingAs="h2"
        icon={<HugeiconsIcon icon={DatabaseRestoreIcon} />}
        action={
          <Button
            type="button"
            variant="ghost-muted"
            size="sm"
            onClick={() => import('../../api/client').then(m => m.openUrl('https://github.com/nicolettas-muggelbude/RechnungsFee/wiki/Backup#aus-lokalem-snapshot'))}
          >
            <HugeiconsIcon icon={BookOpen01Icon} />
            Handbuch
          </Button>
        }
        contentClassName="p-5 space-y-5"
      >
        <p className="text-sm text-muted-foreground">
          Aus einem automatisch erstellten Snapshot – für die schnelle Wiederherstellung nach einem Fehler.
          Kein Passwort, kein Datei-Upload nötig.
        </p>

        {neustartBereit ? (
          <div className="space-y-4">
            <Hinweis ton="emerald">Backup bereit – RechnungsFee stellt die Daten beim Neustart wieder her.</Hinweis>
            {isTauri() ? (
              <Button variant="destructive" onClick={neustart}>
                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} />
                Jetzt neu starten und wiederherstellen
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">Bitte starte RechnungsFee neu um die Wiederherstellung abzuschließen.</p>
            )}
          </div>
        ) : (
          <LokaleBackupListe onErfolg={() => setStatus('bereit')} />
        )}

        <Hinweis ton="blue">
          Lokale Backups enthalten nur die Datenbank – hochgeladene Belege bleiben beim Wiederherstellen unverändert.
        </Hinweis>
      </TitleCard>

      <BackupZipWiederherstellen />

      <TitleCard
        heading="Manuelle Wiederherstellung"
        headingAs="h2"
        icon={<HugeiconsIcon icon={Database01Icon} />}
        contentClassName="p-5 space-y-4"
      >
        <p className="text-sm text-muted-foreground">Alternativ kannst du ein Backup manuell einspielen:</p>
        <ol className="space-y-2 text-sm text-foreground">
          {[
            'RechnungsFee beenden',
            'ZIP entpacken',
            'rechnungsfee.db in den Datenpfad kopieren (vorherige DB ersetzen)',
            'uploads/-Ordner in den Datenpfad kopieren',
            'RechnungsFee neu starten',
          ].map((schritt, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              {schritt}
            </li>
          ))}
        </ol>
        <Abschnitt titel="Datenpfad">
          <PfadListe eintraege={[
            { os: 'Linux',   pfad: `~/.local/share/RechnungsFee/${profilPfad}` },
            { os: 'Windows', pfad: `%APPDATA%\\RechnungsFee\\${profilPfad.replace(/\//g, '\\')}` },
            { os: 'macOS',   pfad: `~/Library/Application Support/RechnungsFee/${profilPfad}` },
          ]} />
        </Abschnitt>
      </TitleCard>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Haupt-Seite
// ---------------------------------------------------------------------------

export function BackupPage() {
  const mxAuto = useMxAuto()
  const [activeTab, setActiveTab] = useState<TabId>('backup')

  return (
    <div className={cn('w-full max-w-5xl px-6 pt-8 pb-6', mxAuto)}>
      <div className="mb-8">
        <h1 className="text-5xl font-normal tracking-tight text-foreground">Backup & Wiederherstellung</h1>
        <p className="mt-1 text-sm text-muted-foreground">Deine Daten sichern und im Notfall wiederherstellen.</p>
      </div>

      <SegmentTabs value={activeTab} onChange={setActiveTab} tabs={TABS} aria-label="Bereich" />

      <div className="mt-6 space-y-6">
        {activeTab === 'backup'            && <BackupTab />}
        {activeTab === 'wiederherstellung' && <WiederherstellungTab />}
      </div>
    </div>
  )
}
