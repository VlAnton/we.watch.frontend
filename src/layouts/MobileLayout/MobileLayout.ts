import './MobileLayout.scss'

import { createNavbar } from '@/components/Navbar/Navbar'

export interface MobileLayoutInstance {
  element: HTMLElement
  setContent: (pageElement: HTMLElement) => void
  cleanup: () => void
}

export interface MainLayoutProps {
  onLogout: () => void
  onNavigateHome: () => void
  getCurrentRoute?: () => string | null
}

export function createMobileLayout(props: MainLayoutProps): MobileLayoutInstance {
  const root = document.createElement('div')
  root.classList.add('mobile-layout')

  const contentSlot = document.createElement('div')
  contentSlot.classList.add('mobile-layout__content')

  const navbar = createNavbar({
    onLogout: props.onLogout,
    onNavigateHome: props.onNavigateHome,
    getCurrentRoute: props.getCurrentRoute
  })
  root.appendChild(navbar.element)
  root.appendChild(contentSlot)

  return {
    element: root,
    setContent(pageElement: HTMLElement) {
      contentSlot.innerHTML = ''
      contentSlot.appendChild(pageElement)
    },
    cleanup() {
      navbar.cleanup()
    }
  }
}
