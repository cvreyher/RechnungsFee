import * as React from 'react'
import { NavLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { NavBereiche, NavMain, type NavBereichDaten } from '@/components/nav-main'
import { NavSecondary } from '@/components/nav-secondary'
import { NavUser } from '@/components/nav-user'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import {
  getFaelligeBuchungsvorlagen,
  getMahnwesenEinstellungen,
  getProfile,
  getUnternehmen,
  pruefKleinunternehmerUStVA,
  pruefZM,
} from '@/api/client'
import { useAnsicht } from '@/hooks/useAnsicht'
import {
  AKZENT_FARBEN,
  auswertungAlle,
  buchhaltungBasis,
  buchhaltungOptional,
  buchungsvorlagenPunkt,
  einstellungen as einstellungenNav,
  fakturierungAlle,
  mahnwesenPunkt,
  sonstige,
  stammdaten,
  type NavKontext,
  type NavPunkt,
} from '@/lib/navigation'

const externeLinks = [
  { label: 'Community', icon: 'forum', url: 'https://community.rechnungsfee.app' },
  { label: 'Handbuch',  icon: 'help',  url: 'https://rechnungsfee.app/handbuch' },
]

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const { einstellungen } = useAnsicht()
  const akzent = (bereich: keyof typeof AKZENT_FARBEN) =>
    einstellungen.menueFarben ? AKZENT_FARBEN[bereich] : undefined

  // --- Daten, von denen die Sichtbarkeit der Menüpunkte abhängt ---------------
  const { data: untRoh } = useQuery({
    queryKey: ['unternehmen'],
    queryFn: getUnternehmen,
    staleTime: 1000 * 60 * 5,
  })
  const unt = untRoh ?? undefined

  // Profilanzeige nur, sobald mehr als ein Profil existiert (siehe Profile.md)
  const { data: profilListe } = useQuery({
    queryKey: ['profile'],
    queryFn: getProfile,
    staleTime: 1000 * 60 * 5,
  })
  const aktivesProfil = profilListe?.profile.find((p) => p.aktiv)?.name
  const mehrereProfile = (profilListe?.profile.length ?? 0) > 1

  const { data: zmPruefung } = useQuery({
    queryKey: ['zm-pruefen'],
    queryFn: pruefZM,
    staleTime: 1000 * 60 * 10,
    enabled: !unt?.ist_kleinunternehmer,
  })

  const { data: mahnwesenEinst } = useQuery({
    queryKey: ['mahnwesen-einstellungen'],
    queryFn: getMahnwesenEinstellungen,
    staleTime: 1000 * 60 * 5,
  })

  // Issue #459: Kleinunternehmer mit §13b/ig. Erwerb müssen dafür eine UStVA abgeben
  const { data: kuPruefung } = useQuery({
    queryKey: ['ustva-ku-pruefen'],
    queryFn: pruefKleinunternehmerUStVA,
    staleTime: 1000 * 60 * 10,
    enabled: !!unt?.ist_kleinunternehmer,
  })

  const { data: faelligeBuchungen = [] } = useQuery({
    queryKey: ['buchungsvorlagen-faellig'],
    queryFn: getFaelligeBuchungsvorlagen,
    enabled: !!unt?.buchungsvorlagen_aktiv,
    refetchInterval: 5 * 60 * 1000,
  })
  const faelligBadge = faelligeBuchungen.length > 0

  // --- Menüpunkte zusammenstellen ------------------------------------------------
  const navKontext: NavKontext = { unt, zm: zmPruefung, kuReverseCharge: kuPruefung?.hat_reverse_charge }

  const fakturierung: NavPunkt[] = [
    ...fakturierungAlle.filter((n) => n.zeigen(unt)),
    // Eigene Tabelle (mahnwesen_einstellungen), nicht Teil von Unternehmen
    ...(mahnwesenEinst?.aktiv ? [mahnwesenPunkt] : []),
  ]

  const buchhaltung: NavPunkt[] = [
    ...buchhaltungBasis,
    ...(unt?.buchungsvorlagen_aktiv ? [{ ...buchungsvorlagenPunkt, badge: faelligBadge }] : []),
    ...buchhaltungOptional.filter((n) => n.zeigen(unt)),
  ]

  const bereiche: NavBereichDaten[] = [
    { label: 'Buchhaltung',   icon: 'menu_book',   items: buchhaltung, badge: faelligBadge, akzent: akzent('buchhaltung') },
    { label: 'Auswertung',    icon: 'trending_up', items: auswertungAlle.filter((n) => n.zeigen(navKontext)), akzent: akzent('auswertung') },
    { label: 'Stammdaten',    icon: 'contacts',    items: stammdaten, akzent: akzent('stammdaten') },
    { label: 'Einstellungen', icon: 'settings',    items: einstellungenNav, akzent: akzent('einstellungen') },
  ]

  const weitere = sonstige.filter((n) => {
    if (n.to === '/datenmigration') return !!unt?.datenmigration_aktiv
    if (n.to === '/profile') return !!unt?.profilmanager_aktiv || mehrereProfile
    return true
  })

  const anzeigeName =
    unt?.firmenname?.trim() ||
    [unt?.vorname, unt?.nachname].filter(Boolean).join(' ') ||
    'Mein Unternehmen'

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="hover:bg-transparent active:bg-transparent">
              <NavLink to="/" end>
                <img src="/logo.svg" alt="" className="size-8 shrink-0" />
                <div className="grid flex-1 text-left leading-tight">
                  <span className="text-base font-bold">
                    <span className="text-slate-800 dark:text-white">Rechnungs</span>
                    <span className="text-[#4F46E5] dark:text-indigo-400">Fee</span>
                  </span>
                  <span className="truncate text-xs text-sidebar-foreground/60">v{__APP_VERSION__}</span>
                </div>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={[{ to: '/', label: 'Dashboard', icon: 'home' }]} />
        <NavMain label="Fakturierung" items={fakturierung} akzent={akzent('fakturierung')} />
        <NavBereiche bereiche={bereiche} />
        <SidebarSeparator className="mt-auto" />
        <NavSecondary items={weitere} extern={externeLinks} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser
          name={anzeigeName}
          email={unt?.email}
          profil={mehrereProfile ? aktivesProfil : undefined}
          profileAnzeigen={!!unt?.profilmanager_aktiv || mehrereProfile}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
