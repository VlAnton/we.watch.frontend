import './ContextMenu.scss'

import loaderSvg from '@/assets/icons/loader.svg?raw'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { setIcon } from '@/utils/setIcon'

interface ContextMenuProps<T> {
  width?: string | 'anchor'
  anchor?: HTMLElement | null
  renderItem?: (item: T) => HTMLElement
  onSelect?: (event: MouseEvent) => void | Promise<void>
}

export function createContextMenu<T>(props: ContextMenuProps<T>) {
  const contextMenu = document.createElement('div')
  contextMenu.className = 'context-menu'

  let anchorEl: HTMLElement | null = props.anchor ?? null
  let currentPlacement: 'bottom' | 'top' | null = null

  const state = reactive({
    opened: false,
    items: [] as T[],
    isLoading: false
  })

  function updatePosition(preservePlacement = false) {
    if (
      !anchorEl &&
      contextMenu.parentElement &&
      contextMenu.parentElement !== document.body
    ) {
      anchorEl = contextMenu.parentElement
    }
    if (!anchorEl) return

    const anchorRect = anchorEl.getBoundingClientRect()

    if (props.width === 'anchor') {
      contextMenu.style.width = `${Math.round(anchorRect.width)}px`
    } else {
      contextMenu.style.width = props.width ?? (store.isMobile ? '220px' : '260px')
    }

    const menuRect = contextMenu.getBoundingClientRect()
    const viewportPadding = 12
    const gap = 6

    let left =
      anchorRect.left + menuRect.width <= window.innerWidth - viewportPadding
        ? anchorRect.left
        : anchorRect.right - menuRect.width

    left = Math.max(
      viewportPadding,
      Math.min(left, window.innerWidth - viewportPadding - menuRect.width)
    )

    if (!preservePlacement || !currentPlacement) {
      currentPlacement =
        anchorRect.bottom + gap + menuRect.height <= window.innerHeight - viewportPadding
          ? 'bottom'
          : 'top'
    }

    let top =
      currentPlacement === 'bottom'
        ? anchorRect.bottom + gap
        : anchorRect.top - gap - menuRect.height

    top = Math.max(
      viewportPadding,
      Math.min(top, window.innerHeight - viewportPadding - menuRect.height)
    )

    contextMenu.style.left = `${Math.round(left)}px`
    contextMenu.style.top = `${Math.round(top)}px`
  }

  function handleOutsideClick(event: MouseEvent) {
    if (!state.opened) return
    const target = event.target as HTMLElement | null
    if (!target) return
    if (
      contextMenu.contains(target) ||
      Boolean(target.closest('.context-menu')) ||
      anchorEl?.contains(target)
    ) {
      return
    }
    state.opened = false
  }

  function handleViewportChange(event?: Event) {
    if (!state.opened) return
    if (event?.target instanceof Node && contextMenu.contains(event.target)) {
      return
    }
    state.opened = false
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
      if (state.opened) {
        if (
          !anchorEl &&
          contextMenu.parentElement &&
          contextMenu.parentElement !== document.body
        ) {
          anchorEl = contextMenu.parentElement
        }
        if (contextMenu.parentElement !== document.body) {
          document.body.appendChild(contextMenu)
        }
        contextMenu.style.display = 'flex'
        updatePosition(false)
      } else {
        contextMenu.style.display = 'none'
        currentPlacement = null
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
        updatePosition(true)
      }
    })
  )

  unsubs.push(
    effect(() => {
      contextMenu.innerHTML = ''
      const fragment = document.createDocumentFragment()
      state.items.forEach((item) => {
        if (!props.renderItem) return
        fragment.appendChild(props.renderItem(item))
      })
      contextMenu.appendChild(fragment)

      if (state.opened) {
        updatePosition(true)
      }
    })
  )

  document.addEventListener('click', handleOutsideClick, true)
  window.addEventListener('scroll', handleViewportChange, {
    passive: true,
    capture: true
  })
  window.addEventListener('resize', handleViewportChange, { passive: true })

  if (props.onSelect) {
    contextMenu.addEventListener('click', (event) => {
      if (state.isLoading) return
      props.onSelect!(event)
    })
  }

  return {
    element: contextMenu,
    setAnchor(element: HTMLElement | null) {
      anchorEl = element
    },
    setItems(items: T[]) {
      state.items = items
    },
    setItemLoading,
    setLoading(loading: boolean) {
      state.isLoading = loading
    },
    getIsOpened() {
      return state.opened
    },
    open(anchor?: HTMLElement | null) {
      if (anchor !== undefined) {
        anchorEl = anchor
      }
      state.opened = true
    },
    close() {
      state.opened = false
    },
    cleanup() {
      document.removeEventListener('click', handleOutsideClick, true)
      window.removeEventListener('scroll', handleViewportChange, true)
      window.removeEventListener('resize', handleViewportChange)
      unsubs.forEach((unsub) => unsub())
      contextMenu.remove()
    }
  }
}
