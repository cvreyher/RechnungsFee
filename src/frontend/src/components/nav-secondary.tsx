import * as React from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import { NavIcon } from '@/components/nav-icon'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { openUrl } from '@/api/client'
import { istAktiv, type NavPunkt } from '@/lib/navigation'

export type ExternerLink = { label: string; icon: string; url: string }

export function NavSecondary({
  items,
  extern,
  ...props
}: {
  items: NavPunkt[]
  extern: ExternerLink[]
} & React.ComponentPropsWithoutRef<typeof SidebarGroup>) {
  const { pathname } = useLocation()
  const { isMobile, setOpenMobile } = useSidebar()
  const schliessen = () => { if (isMobile) setOpenMobile(false) }

  return (
    <SidebarGroup {...props}>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.to}>
              <SidebarMenuButton asChild size="sm" isActive={istAktiv(item.to, pathname)}>
                <NavLink to={item.to} onClick={schliessen}>
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          {extern.map((link) => (
            <SidebarMenuItem key={link.url}>
              <SidebarMenuButton size="sm" onClick={() => openUrl(link.url)}>
                <NavIcon name={link.icon} />
                <span>{link.label}</span>
                <NavIcon name="open_in_new" className="ml-auto" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
