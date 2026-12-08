import './Navbar.scss'

import homeSvg from '@/assets/icons/home.svg?raw'
import logoutSvg from '@/assets/icons/logout.svg?raw'
import movieSvg from '@/assets/icons/movie.svg?raw'
import roomsSvg from '@/assets/icons/rooms.svg?raw'
import { effect } from '@/state/reactivity'

import navbarTemplate from './Navbar.html?raw'
import { createNavItem } from './NavItem/NavItem'

export interface NavbarProps {
  onLogout?: () => void
  onNavigateHome?: () => void
  getCurrentRoute?: () => string | null
}

const navbarTemplateEl = document.createElement('template')
navbarTemplateEl.innerHTML = navbarTemplate

export function createNavbar(props: NavbarProps = {}) {
  const navbar = navbarTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const navbarTabsEl = navbar.querySelector<HTMLElement>('.navbar__items')!

  const homePageNavItem = createNavItem({
    text: 'главная',
    href: '/',
    icon: homeSvg
  })
  const roomsNavItem = createNavItem({
    text: 'комнаты',
    href: '/rooms',
    icon: roomsSvg
  })
  const moviesNavItem = createNavItem({
    text: 'фильмы',
    href: '/movies',
    icon: movieSvg
  })

  navbarTabsEl.appendChild(homePageNavItem.element)
  navbarTabsEl.appendChild(roomsNavItem.element)
  navbarTabsEl.appendChild(moviesNavItem.element)

  const navItems = [
    { instance: homePageNavItem, href: '/' },
    { instance: roomsNavItem, href: '/rooms' },
    { instance: moviesNavItem, href: '/movies' }
  ]

  const cleanup = effect(() => {
    const path = props.getCurrentRoute?.()
    if (!path) return

    for (const { instance, href } of navItems) {
      const isActive = path === href || (href !== '/' && path.startsWith(href))
      instance.toggleActive(isActive)
    }
  })

  const logoutNavItem = createNavItem({
    icon: logoutSvg,
    text: 'выйти',
    href: '/movies',
    onClick: props.onLogout
  })

  navbar.appendChild(logoutNavItem.element)

  return {
    element: navbar,
    cleanup() {
      cleanup()
      navItems.forEach(({ instance }) => instance.cleanup())
    }
  }
}
