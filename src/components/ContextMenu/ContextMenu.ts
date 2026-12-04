import './ContextMenu.scss'

import loaderSvg from '@/assets/icons/loader.svg?raw'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { setIcon } from '@/utils/setIcon'

interface ContextMenuProps<T> {
  width?: string
  renderItem?: (item: T) => HTMLElement
  onSelect?: (event: MouseEvent) => void | Promise<void>
}

export interface ContextMenu<T> {
  element: HTMLDivElement
  setItems: (items: T[]) => void
  setItemLoading: (itemEl: HTMLElement | null, loading: boolean) => void
  setLoading: (loading: boolean) => void
  open: () => void
  close: () => void
  cleanup: () => void
}

export function createContextMenu<T>(props: ContextMenuProps<T>): ContextMenu<T> {
  const contextMenu = document.createElement('div')
  contextMenu.className = 'context-menu'

  const state = reactive({
    opened: false,
    items: [] as T[],
    isLoading: false
  })

  function updatePosition() {
    contextMenu.classList.remove(
      'context-menu--align-right',
      'context-menu--align-top',
      'context-menu--mobile'
    )

    if (store.isMobile) {
      contextMenu.classList.add('context-menu--mobile')
    }

    if (props.width) {
      contextMenu.style.width = '100%'
    }

    const rect = contextMenu.getBoundingClientRect()
    const viewportPadding = 16

    if (rect.right > window.innerWidth - viewportPadding) {
      contextMenu.classList.add('context-menu--align-right')
    }

    if (rect.bottom > window.innerHeight - viewportPadding) {
      contextMenu.classList.add('context-menu--align-top')
    }
  }

  function setItemLoading(itemEl: HTMLElement | null, loading: boolean) {
    if (!itemEl) return

    itemEl.classList.toggle('context-menu__item--loading', loading)
    const existingLoader = itemEl.querySelector('.context-menu__item-loader')

    if (loading) {
      if (!existingLoader) {
        const loaderEl = document.createElement('span')
        loaderEl.className = 'context-menu__item-loader'
        setIcon(loaderSvg, loaderEl)
        itemEl.appendChild(loaderEl)
      }
    } else if (existingLoader) {
      existingLoader.remove()
    }
  }

  const unsubs: Array<() => void> = []

  unsubs.push(
    effect(() => {
      contextMenu.style.display = state.opened ? 'flex' : 'none'

      if (state.opened) {
        updatePosition()
      }
    })
  )

  unsubs.push(
    effect(() => {
      contextMenu.classList.toggle('context-menu--loading', state.isLoading)
    })
  )

  unsubs.push(
    effect(() => {
      void store.isMobile
      if (state.opened) {
        updatePosition()
      }
    })
  )

  unsubs.push(
    effect(() => {
      contextMenu.innerHTML = ''
      const fragment = document.createDocumentFragment()
      state.items.forEach((item) => {
        if (!props.renderItem) return
        const itemRendered = props.renderItem(item)
        fragment.appendChild(itemRendered)
      })

      contextMenu.appendChild(fragment)

      if (state.opened) {
        updatePosition()
      }
    })
  )

  if (props.onSelect) {
    contextMenu.addEventListener('click', (event) => {
      if (state.isLoading) return
      props.onSelect!(event)
    })
  }

  return {
    element: contextMenu,
    setItems(items: T[]) {
      state.items = items
    },
    setItemLoading,
    setLoading(loading: boolean) {
      state.isLoading = loading
    },
    open() {
      state.opened = true
    },
    close() {
      state.opened = false
    },
    cleanup() {
      unsubs.forEach((unsub) => unsub())
    }
  }
}
