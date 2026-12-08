import './NavItem.scss'

import { createIconButton } from '@/components/IconButton/IconButton'
import { effect, reactive } from '@/state/reactivity'

interface Props {
  text: string
  icon: string | SVGElement | HTMLElement
  href: string
  onClick?: () => void
}

export function createNavItem(props: Props) {
  const state = reactive({
    isActive: false
  })

  const navItemEl = document.createElement('a')
  navItemEl.href = props.href

  navItemEl.classList.add('nav-item')

  const navItemTextEl = document.createElement('p')
  navItemTextEl.classList.add('nav-item__text')
  navItemTextEl.textContent = props.text

  const dummyIconBtn = createIconButton({
    type: 'transparent',
    icon: props.icon,
    size: 's',
    unclickable: true
  })
  navItemEl.appendChild(dummyIconBtn.element)
  navItemEl.appendChild(navItemTextEl)

  if (props.onClick) {
    navItemEl.addEventListener('click', props.onClick)
  }

  const cleanup = effect(() => {
    navItemEl.classList.toggle('nav-item--active', state.isActive)
  })

  return {
    element: navItemEl,
    get isActive(): boolean {
      return state.isActive
    },
    set isActive(value: boolean) {
      state.isActive = value
    },
    toggleActive(isActive: boolean) {
      state.isActive = isActive
    },
    cleanup
  }
}
