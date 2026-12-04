import './ContextMenu.scss'

import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'

interface ContextMenuProps<T> {
  width?: string
  renderItem?: (item: T) => HTMLElement
  onSelect?: (event: MouseEvent) => void | Promise<void>
}

export function createContextMenu<T>(props: ContextMenuProps<T>) {
  const contextMenu = document.createElement('div')
  contextMenu.className = 'context-menu'

  const state = reactive({
    opened: false,
    items: [] as T[]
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
    contextMenu.addEventListener('click', props.onSelect)
  }

  return {
    element: contextMenu,
    setItems(items: T[]) {
      state.items = items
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
