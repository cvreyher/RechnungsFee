import { useNavigate } from 'react-router-dom'

import { NavIcon } from '@/components/nav-main'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'

function initialen(name: string): string {
  const teile = name.trim().split(/\s+/).filter(Boolean)
  if (teile.length === 0) return 'RF'
  return (teile[0][0] + (teile[1]?.[0] ?? '')).toUpperCase()
}

/** Unternehmen und aktives Profil unten in der Sidebar (an Stelle des Benutzerkontos). */
export function NavUser({
  name,
  email,
  profil,
  profileAnzeigen,
}: {
  name: string
  email?: string
  profil?: string
  profileAnzeigen: boolean
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const navigate = useNavigate()
  const gehe = (to: string) => {
    navigate(to)
    if (isMobile) setOpenMobile(false)
  }
  const unterzeile = profil ? `Profil: ${profil}` : email

  const kopf = (
    <>
      <Avatar className="size-8 rounded-lg">
        <AvatarFallback className="rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          {initialen(name)}
        </AvatarFallback>
      </Avatar>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{name}</span>
        {unterzeile && <span className="truncate text-xs text-muted-foreground">{unterzeile}</span>}
      </div>
    </>
  )

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              {kopf}
              <NavIcon name="unfold_more" className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">{kopf}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => gehe('/unternehmen')}>
                <NavIcon name="business" /> Unternehmen
              </DropdownMenuItem>
              {profileAnzeigen && (
                <DropdownMenuItem onSelect={() => gehe('/profile')}>
                  <NavIcon name="switch_account" /> Profil wechseln
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => gehe('/ansicht')}>
                <NavIcon name="tune" /> Ansicht
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => gehe('/backup')}>
              <NavIcon name="save" /> Backup
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
