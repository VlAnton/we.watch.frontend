import './MovieCard.scss'

import { addToWatchlist, getUserRoomsWithMovies, removeFromWatchlist } from '@/api/rooms'
import { RoomWithMovies } from '@/api/rooms/types'
import { MediaItem } from '@/api/types'
import closeIconSvg from '@/assets/icons/close.svg?raw'
import plusIconSvg from '@/assets/icons/plus.svg?raw'
import { router } from '@/main'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { applySmartTitleClamp } from '@/utils/clamp'

import { createButton } from '../Button/Button'
import { createContextMenu } from '../ContextMenu/ContextMenu'
import { createIconButton } from '../IconButton/IconButton'
import { createPoster } from '../Image/Image'
import { createRoomModal } from '../Modal/CreateRoomModal/CreateRoomModal'
import { toast } from '../Toast/Toast'
import movieCardTemplate from './MovieCard.html?raw'

interface MovieCardProps extends MediaItem {
  viewOnly?: boolean
  deleteOnly?: boolean
  showContextMenu?: boolean
  onRoomDelete?: () => void
}

const movieCardTemplateEl = document.createElement('template')
movieCardTemplateEl.innerHTML = movieCardTemplate

export function createMovieCard(props: MovieCardProps) {
  const movieCardEl = movieCardTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLAnchorElement

  const currentRoomId = router.params.roomId ? parseInt(router.params.roomId, 10) : null
  const isDeleteOnly = Boolean(props.deleteOnly)
  const hasContextMenu = !isDeleteOnly && Boolean(props.showContextMenu)

  movieCardEl.id = `movie-${props.movieId}`
  movieCardEl.href = currentRoomId
    ? `/rooms/${currentRoomId}/movies/${props.movieId}?${props.mediaType}`
    : `/movies/${props.movieId}?${props.mediaType}`

  const cardTitle = movieCardEl.querySelector<HTMLElement>('.card__title')!
  const cardActions = movieCardEl.querySelector<HTMLElement>('.movie-card__actions')!
  const cardImgContainer = movieCardEl.querySelector<HTMLElement>(
    '.movie-card__img-container'
  )!

  const state = reactive({ actionsHovered: false })

  cardTitle.textContent = props.title
  cardTitle.title = props.title
  applySmartTitleClamp(cardTitle, props.title)

  const posterElement = createPoster({
    posterPath: props.posterPath,
    title: props.title,
    targetSize: 'w342'
  })
  cardImgContainer.appendChild(posterElement)

  let isSubmitting = false

  function isMovieInRoom(roomId: number | null): boolean {
    if (!roomId) return false
    const targetRoom = store.roomsWithMovies.find((room) => room.id === roomId)
    return Boolean(targetRoom?.watchlist.some((movie) => movie.movieId === props.movieId))
  }

  function getActionIcon(): string {
    if (isDeleteOnly) return closeIconSvg
    if (hasContextMenu) return plusIconSvg
    return isMovieInRoom(currentRoomId) ? closeIconSvg : plusIconSvg
  }

  const contextMenu = createContextMenu({
    renderItem(room: RoomWithMovies) {
      const inRoom = room.watchlist.some((movie) => movie.movieId === props.movieId)
      const itemEl = document.createElement('div')
      itemEl.className = 'context-menu__item'
      itemEl.textContent = room.name
      itemEl.dataset.roomId = String(room.id)

      if (inRoom) {
        itemEl.classList.add('context-menu__item--active')
      }
      return itemEl
    },
    async onSelect(event: MouseEvent) {
      event.preventDefault()
      event.stopPropagation()

      const target = event.target as HTMLElement | null
      const currentItem = target?.closest<HTMLElement>('.context-menu__item')
      if (!currentItem || isSubmitting) return

      const roomId = Number(currentItem.dataset.roomId)
      const roomName = currentItem.textContent?.toLowerCase() ?? ''
      const alreadyInRoom = isMovieInRoom(roomId)

      isSubmitting = true
      contextMenu.setItemLoading(currentItem, true)

      try {
        const res = alreadyInRoom
          ? await removeFromWatchlist(roomId, props.movieId)
          : await addToWatchlist(props, roomId)

        toast.success(
          alreadyInRoom
            ? `фильм «${res.item.title.toLowerCase()}» успешно удален из списка комнаты «${roomName}»`
            : `фильм «${res.item.title.toLowerCase()}» успешно добавлен в список комнаты «${roomName}»`,
          { title: 'успех' }
        )

        await syncRoomsState()
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message.toLowerCase() : 'ошибка сети'
        toast.error(message, {
          title: alreadyInRoom ? 'ошибка удаления фильма' : 'ошибка добавления фильма'
        })
      } finally {
        isSubmitting = false
        contextMenu.setItemLoading(currentItem, false)
      }
    }
  })

  async function syncRoomsState() {
    store.roomsWithMovies = await getUserRoomsWithMovies()
    if (hasContextMenu) {
      contextMenu.setItems(store.roomsWithMovies)
    }
    if (props.onRoomDelete) {
      props.onRoomDelete()
    }
  }

  const createModal = createRoomModal({})
  const createRoomBtn = createButton({
    text: 'Создать комнату',
    size: 's',
    width: '100%',
    type: 'primary',
    onClick: () => createModal.open()
  })
  const contextMenuEmpty = createContextMenu({
    renderItem(item: HTMLElement | string): HTMLElement {
      if (typeof item === 'string') {
        const p = document.createElement('p')
        p.classList.add('context-menu__item--empty')
        p.textContent = item
        return p
      } else {
        const div = document.createElement('div')
        div.classList.add('context-menu__item--empty')
        div.appendChild(item)
        return div
      }
    }
  })

  const actionBtn = createIconButton({
    icon: getActionIcon(),
    size: 's',
    type: 'primary',
    async onClick(event) {
      event?.preventDefault()
      event?.stopPropagation()

      if (hasContextMenu) {
        const isOpening = contextMenu.element.style.display !== 'flex'
        if (isOpening && store.roomsWithMovies.length) {
          contextMenu.setItems(store.roomsWithMovies)
          contextMenu.open()
        } else if (isOpening && !store.roomsWithMovies.length) {
          contextMenuEmpty.setItems([
            'для добавления фильма необходимо создать комнату',
            createRoomBtn.element
          ])
          contextMenuEmpty.open()
        } else {
          contextMenu.close()
        }
        return
      }

      if (!currentRoomId || isSubmitting) return
      isSubmitting = true
      actionBtn.setLoading(true)
      actionBtn.element.disabled = true

      const shouldRemove = isDeleteOnly || isMovieInRoom(currentRoomId)

      try {
        const res = shouldRemove
          ? await removeFromWatchlist(currentRoomId, props.movieId)
          : await addToWatchlist(props, currentRoomId)

        toast.success(
          shouldRemove
            ? `фильм «${res.item.title.toLowerCase()}» успешно удален из списка для просмотра`
            : `фильм «${res.item.title.toLowerCase()}» успешно добавлен в список для просмотра`,
          { title: 'успех' }
        )

        await syncRoomsState()
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message.toLowerCase() : 'ошибка сети'
        toast.error(message, {
          title: shouldRemove ? 'ошибка удаления фильма' : 'ошибка добавления фильма'
        })
      } finally {
        isSubmitting = false
        actionBtn.setLoading(false)
        actionBtn.element.disabled = false
      }
    }
  })

  const unsubs: Array<() => void> = []

  if (!isDeleteOnly && !hasContextMenu) {
    unsubs.push(
      effect(() => {
        actionBtn.setIcon(getActionIcon())
        actionBtn.setType(isMovieInRoom(currentRoomId) ? 'secondary' : 'primary')
      })
    )
  }

  unsubs.push(
    effect(() => {
      cardActions.classList.toggle('movie-card__actions--hovered', state.actionsHovered)
    })
  )

  movieCardEl.addEventListener('mouseover', () => {
    state.actionsHovered = true
  })

  function handleMouseLeave() {
    if (contextMenu.getIsOpened()) {
      return
    }
    state.actionsHovered = false
  }

  if (hasContextMenu) {
    movieCardEl.addEventListener('mouseleave', handleMouseLeave)
    cardActions.addEventListener('mouseleave', handleMouseLeave)
    document.addEventListener('click', () => {
      if (!contextMenu.getIsOpened()) {
        state.actionsHovered = false
      }
    })

    actionBtn.element.appendChild(contextMenu.element)
    actionBtn.element.appendChild(contextMenuEmpty.element)
  }

  if (!props.viewOnly) {
    cardActions.appendChild(actionBtn.element)
  }

  return movieCardEl
}
