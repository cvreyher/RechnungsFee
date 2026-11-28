import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { AKTIV_KLASSEN, istAktiv, type NavPunkt } from '@/lib/navigation'
import { cn } from '@/lib/utils'

export function NavIcon({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('material-symbols-outlined shrink-0', className)}
      style={{ fontSize: '18px', fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 20" }}
    >
      {name}
    </span>
  )
}

function Punkt({ badge }: { badge?: boolean }) {
  if (!badge) return null
  return <span className="ml-auto size-2 shrink-0 rounded-full bg-orange-500" aria-label="Fällig" />
}

/** Schließt die Sidebar auf kleinen Bildschirmen nach einem Klick (Sheet-Modus). */
function useSchliessenMobil() {
  const { isMobile, setOpenMobile } = useSidebar()
  return () => { if (isMobile) setOpenMobile(false) }
}

// ---------------------------------------------------------------------------
// Flache Gruppe (Dashboard, Fakturierung)
// ---------------------------------------------------------------------------

export function NavMain({
  label,
  items,
  akzent,
}: {
  label?: string
  items: NavPunkt[]
  akzent?: string
}) {
  const { pathname } = useLocation()
  const schliessen = useSchliessenMobil()

  return (
    <SidebarGroup className={cn(akzent && `border-l-2 ${akzent}`)}>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton
              asChild
              tooltip={item.label}
              isActive={istAktiv(item.to, pathname)}
              className={AKTIV_KLASSEN}
            >
              <NavLink to={item.to} end={item.to === '/'} onClick={schliessen}>
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                <Punkt badge={item.badge} />
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}

// ---------------------------------------------------------------------------
// Aufklappbarer Bereich (Buchhaltung, Auswertung, Stammdaten, Einstellungen)
// ---------------------------------------------------------------------------

export type NavBereichDaten = {
  label: string
  icon: string
  items: NavPunkt[]
  badge?: boolean
  akzent?: string
}

function NavBereich({ label, icon, items, badge, akzent }: NavBereichDaten) {
  const { pathname } = useLocation()
  const schliessen = useSchliessenMobil()
  const aktiv = items.some((i) => istAktiv(i.to, pathname))

  // Aufklapp-Zustand wie bisher pro Bereich in localStorage merken
  const storageKey = `sidebar_open_${label}`
  const gespeichert = () => {
    try { return localStorage.getItem(storageKey) } catch { return null }
  }
  // Beim Betreten einer Seite des Bereichs aufklappen - außer der Bereich wurde bewusst zugeklappt
  const [offen, setOffen] = useState(() => gespeichert() === 'true' || (aktiv && gespeichert() !== 'false'))
  const [warAktiv, setWarAktiv] = useState(aktiv)
  if (aktiv !== warAktiv) {
    setWarAktiv(aktiv)
    if (aktiv && gespeichert() !== 'false') setOffen(true)
  }
  useEffect(() => {
    if (!offen) return
    try { localStorage.setItem(storageKey, 'true') } catch { /* ignorieren */ }
  }, [offen, storageKey])

  const umschalten = (next: boolean) => {
    setOffen(next)
    try { localStorage.setItem(storageKey, String(next)) } catch { /* ignorieren */ }
  }

  return (
    <Collapsible asChild open={offen} onOpenChange={umschalten} className="group/collapsible">
      <SidebarMenuItem className={cn(akzent && `border-l-2 ${akzent} rounded-none`)}>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton tooltip={label} className={cn(offen && 'text-indigo-600 dark:text-indigo-400')}>
            <NavIcon name={icon} />
            <span>{label}</span>
            {badge && <span className="size-2 shrink-0 rounded-full bg-orange-500" aria-label="Fällig" />}
            <NavIcon
              name="chevron_right"
              className="ml-auto text-sidebar-foreground/60 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"
            />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {items.map((item) => (
              <SidebarMenuSubItem key={item.to}>
                <SidebarMenuSubButton asChild isActive={istAktiv(item.to, pathname)} className={AKTIV_KLASSEN}>
                  <NavLink to={item.to} onClick={schliessen}>
                    <span>{item.label}</span>
                    <Punkt badge={item.badge} />
                  </NavLink>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

export function NavBereiche({ bereiche }: { bereiche: NavBereichDaten[] }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Bereiche</SidebarGroupLabel>
      <SidebarMenu>
        {bereiche.map((b) => <NavBereich key={b.label} {...b} />)}
      </SidebarMenu>
    </SidebarGroup>
  )
}
