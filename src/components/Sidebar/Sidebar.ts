import './Sidebar.scss'

import burgerSvg from '@/assets/icons/burger.svg?raw'
import logoutSvg from '@/assets/icons/logout.svg?raw'
import movieSvg from '@/assets/icons/movie.svg?raw'
import roomsSvg from '@/assets/icons/rooms.svg?raw'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'

import { createIconButton } from '../IconButton/IconButton'
import { createTab } from '../Tab/Tab'
import sidebarTemplate from './Sidebar.html?raw'

export interface SidebarProps {
  onLogout?: () => void
  onNavigateHome?: () => void
  getCurrentRoute?: () => string | null
}

const sidebarTemplateEl = document.createElement('template')
sidebarTemplateEl.innerHTML = sidebarTemplate

export function createSidebar(props: SidebarProps = {}) {
  const sidebar = sidebarTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const sidebarHeaderEl = sidebar.querySelector<HTMLElement>(
    '.app-sidebar-inner__header'
  )!
  const sidebarActionsEl = sidebar.querySelector<HTMLElement>(
    '.app-sidebar-inner__actions'
  )!
  const sidebarTabsEl = sidebar.querySelector<HTMLElement>('.app-sidebar-inner__tabs')!
  const logoLink = sidebar.querySelector<HTMLAnchorElement>('.app-sidebar-inner__logo')!

  const state = reactive({
    opened: false
  })

  const roomsTab = createTab({
    text: 'комнаты',
    href: '/rooms',
    size: 's',
    width: store.isMobile ? '100%' : 'fit-content',
    icon: roomsSvg,
    showText: state.opened
  })
  const moviesTab = createTab({
    text: 'фильмы',
    href: '/movies',
    size: 's',
    width: store.isMobile ? '100%' : 'fit-content',
    icon: movieSvg,
    showText: state.opened
  })

  sidebarTabsEl.appendChild(roomsTab.element)
  sidebarTabsEl.appendChild(moviesTab.element)

  const tabs = [
    { instance: roomsTab, href: '/rooms' },
    { instance: moviesTab, href: '/movies' }
  ]

  const unsubs: Array<() => void> = []

  unsubs.push(
    effect(() => {
      sidebar.classList.toggle('app-sidebar--opened', state.opened)
      tabs.forEach(({ instance }) => {
        instance.toggleShowText(state.opened)
      })
    })
  )

  const burgerBtn = createIconButton({
    size: 's',
    icon: burgerSvg,
    type: 'transparent',
    onClick() {
      state.opened = !state.opened
    }
  })
  sidebarHeaderEl.prepend(burgerBtn.element)

  // Закрытие при клике на затемнённый оверлей (вне .app-sidebar-inner)
  sidebar.addEventListener('click', (e) => {
    if (e.target === sidebar && state.opened) {
      state.opened = false
    }
  })

  unsubs.push(
    effect(() => {
      const path = props.getCurrentRoute?.()
      if (!path) return

      for (const { instance, href } of tabs) {
        const isActive = path === href || path.startsWith(href)
        instance.toggleActive(isActive)
      }
    })
  )

  const logoutBtn = createIconButton({
    icon: logoutSvg,
    size: 's',
    type: 'transparent',
    onClick: props.onLogout
  })

  logoLink.addEventListener('click', (e) => {
    e.preventDefault()
    if (props.onNavigateHome) {
      props.onNavigateHome()
    } else {
      window.location.href = '/'
    }
  })

  sidebarActionsEl.appendChild(logoutBtn.element)

  return {
    element: sidebar,
    cleanup() {
      unsubs.forEach((unsub) => unsub())
      tabs.forEach(({ instance }) => instance.cleanup())
    }
  }
}
