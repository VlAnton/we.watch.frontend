import './Tab.scss'

import { router } from '@/main'
import { effect, reactive } from '@/state/reactivity'

import { createIconButton } from '../IconButton/IconButton'

interface Props {
  text: string
  size: 's' | 'm' | 'l'
  type?: 'button' | 'link'
  width?: string
  href?: string
  icon?: string | SVGElement | HTMLElement
  showText?: boolean
}

export function createTab(props: Props) {
  const state = reactive({
    isActive: false,
    showText: props.showText ?? true
  })

  const tabType = props.type ?? 'a'
  const tabEl = document.createElement(tabType)

  if (props.icon) {
    const dummyIconBtn = createIconButton({
      type: 'transparent',
      icon: props.icon,
      size: 's',
      unclickable: true
    })
    tabEl.appendChild(dummyIconBtn.element)
  }

  const tabClass = props.type ?? 'link'
  tabEl.classList.add(tabClass, `${tabClass}--${props.size}`, 'tab')

  const tabTextEl = document.createElement('p')
  tabTextEl.classList.add('tab__text')
  tabTextEl.textContent = props.text
  tabEl.appendChild(tabTextEl)

  if (tabType === 'a') {
    ;(tabEl as HTMLLinkElement).href = props.href ?? '#'
  }

  if (props.width) {
    tabEl.style.width = props.width
  }

  const cleanup = effect(() => {
    tabEl.classList.toggle('tab--active', state.isActive)

    const isTextVisible = state.showText || props.type === 'button'
    tabTextEl.style.display = isTextVisible ? 'block' : 'none'
  })

  if (props.type === 'button') {
    tabEl.addEventListener('click', () => {
      if (props.href) {
        router.navigate(props.href)
        return
      }
      state.isActive = true
    })
  }

  return {
    element: tabEl,
    get isActive(): boolean {
      return state.isActive
    },
    set isActive(value: boolean) {
      state.isActive = value
    },
    toggleActive(isActive: boolean) {
      state.isActive = isActive
    },
    toggleShowText(showText: boolean) {
      state.showText = showText
    },
    cleanup
  }
}
