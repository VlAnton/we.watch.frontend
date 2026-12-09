import './MovieCard.scss'

import {
  addToWatchlist,
  getUserRoomsWithMovies,
  removeFromWatchlist,
  updateMovieWatchStatus
} from '@/api/rooms'
import { RoomWithMovies, WatchStatus } from '@/api/rooms/types'
import { MediaItem } from '@/api/types'
import checkSvg from '@/assets/icons/check.svg?raw'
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
  const safeMediaType: 'movie' | 'tv' = props.mediaType === 'tv' ? 'tv' : 'movie'

  movieCardEl.id = `movie-${props.movieId}`
  movieCardEl.href = currentRoomId
    ? `/rooms/${currentRoomId}/movies/${props.movieId}?${safeMediaType}`
    : `/movies/${props.movieId}?${safeMediaType}`

  const cardTitle = movieCardEl.querySelector<HTMLElement>('.card__title')!
  const cardActions = movieCardEl.querySelector<HTMLElement>('.movie-card__actions')!
  const cardImgContainer = movieCardEl.querySelector<HTMLElement>(
    '.movie-card__img-container'
  )!
  const cardWatchedBadge = movieCardEl.querySelector<HTMLElement>('.movie-card__status')!

  const state = reactive({
    actionsHovered: false
  })

  requestAnimationFrame(() => {
    if (movieCardEl.matches(':hover')) {
      state.actionsHovered = true
    }
  })

  cardTitle.textContent = props.title
  cardTitle.title = props.title
  applySmartTitleClamp(cardTitle, props.title)

  const posterElement = createPoster({
    posterPath: props.posterPath,
    title: props.title,
    targetSize: 'w342'
  })
  cardImgContainer.appendChild(posterElement)

  let isFavoritesSubmitting = false
  let isStatusSubmitting = false

  function getMovieInRoom(roomId: number | null) {
    if (!roomId) return undefined
    const targetRoom = store.roomsWithMovies.find((room) => room.id === roomId)
    return targetRoom?.watchlist.find((movie) => movie.movieId === props.movieId)
  }

  function isMovieInRoom(roomId: number | null): boolean {
    return Boolean(getMovieInRoom(roomId))
  }

  function getMovieStatusInRoom(roomId: number | null): WatchStatus {
    const movieInStore = getMovieInRoom(roomId)
    if (movieInStore?.status) return movieInStore.status
    if (roomId === currentRoomId && props.status) return props.status
    return 'to_watch'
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
      if (!currentItem || isFavoritesSubmitting) return

      const roomId = Number(currentItem.dataset.roomId)
      const roomName = currentItem.textContent?.toLowerCase() ?? ''
      const alreadyInRoom = isMovieInRoom(roomId)

      isFavoritesSubmitting = true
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
        isFavoritesSubmitting = false
        contextMenu.setItemLoading(currentItem, false)
        syncHoverWithCursor()
      }
    }
  })

  async function syncRoomsState() {
    store.roomsWithMovies = await getUserRoomsWithMovies()
    if (hasContextMenu) {
      contextMenu.setItems(store.roomsWithMovies)
      statusContextMenu.setItems(store.roomsWithMovies)
    }
    if (props.onRoomDelete) {
      props.onRoomDelete()
    }
  }

  function createEmptyRoomsMenu() {
    const createModal = createRoomModal({})
    const emptyMenu = createContextMenu({
      renderItem(item: HTMLElement | string): HTMLElement {
        if (typeof item === 'string') {
          const p = document.createElement('p')
          p.classList.add('context-menu__item--empty')
          p.textContent = item
          return p
        }
        const div = document.createElement('div')
        div.classList.add('context-menu__item--empty')
        div.appendChild(item)
        return div
      }
    })

    const createRoomBtn = createButton({
      text: 'Создать комнату',
      size: 's',
      width: '100%',
      type: 'primary',
      onClick: (e) => {
        e?.preventDefault()
        e?.stopPropagation()
        emptyMenu.close()
        syncHoverWithCursor()
        createModal.open()
      }
    })

    return {
      menu: emptyMenu,
      openWithPrompt(anchor?: HTMLElement | null) {
        emptyMenu.setItems([
          'для добавления фильма необходимо создать комнату',
          createRoomBtn.element
        ])
        emptyMenu.open(anchor)
        state.actionsHovered = true
      }
    }
  }

  const favoritesEmptyMenu = createEmptyRoomsMenu()
  const statusEmptyMenu = createEmptyRoomsMenu()

  const statusContextMenu = createContextMenu({
    renderItem(room: RoomWithMovies) {
      const movieInRoom = room.watchlist.find((movie) => movie.movieId === props.movieId)
      const isWatched = movieInRoom?.status === 'watched'
      const itemEl = document.createElement('div')
      itemEl.className = 'context-menu__item'
      itemEl.textContent = room.name
      itemEl.dataset.roomId = String(room.id)

      if (isWatched) {
        itemEl.classList.add('context-menu__item--active')
      }
      return itemEl
    },
    async onSelect(event: MouseEvent) {
      event.preventDefault()
      event.stopPropagation()

      const target = event.target as HTMLElement | null
      const currentItem = target?.closest<HTMLElement>('.context-menu__item')
      if (!currentItem || isStatusSubmitting) return

      const roomId = Number(currentItem.dataset.roomId)
      const inRoom = isMovieInRoom(roomId)
      const alreadyWatched = getMovieStatusInRoom(roomId) === 'watched'
      const nextStatus: WatchStatus = alreadyWatched ? 'to_watch' : 'watched'

      isStatusSubmitting = true
      statusContextMenu.setItemLoading(currentItem, true)

      try {
        if (!inRoom) {
          await addToWatchlist(props, roomId)
        }

        const res = await updateMovieWatchStatus(
          roomId,
          props.movieId,
          nextStatus,
          safeMediaType
        )
        const isNowWatched = res.item.status === 'watched'

        toast.success(
          isNowWatched
            ? `фильм «${res.item.title.toLowerCase()}» успешно просмотрен`
            : `фильм «${res.item.title.toLowerCase()}» успешно помечен как непросмотренный`
        )

        await syncRoomsState()
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message.toLowerCase() : 'ошибка сети'
        toast.error(message, {
          title: 'ошибка выставления статуса'
        })
      } finally {
        isStatusSubmitting = false
        statusContextMenu.setItemLoading(currentItem, false)
        syncHoverWithCursor()
      }
    }
  })

  const statusButton = createIconButton({
    icon: checkSvg,
    size: 's',
    type:
      getMovieStatusInRoom(currentRoomId) === 'watched' && !hasContextMenu
        ? 'secondary'
        : 'primary',
    async onClick(event) {
      event?.preventDefault()
      event?.stopPropagation()

      if (hasContextMenu) {
        contextMenu.close()
        favoritesEmptyMenu.menu.close()

        const isOpening =
          !statusContextMenu.getIsOpened() && !statusEmptyMenu.menu.getIsOpened()

        if (!isOpening) {
          statusContextMenu.close()
          statusEmptyMenu.menu.close()
          syncHoverWithCursor()
          return
        }

        state.actionsHovered = true

        if (store.roomsWithMovies.length === 0) {
          store.roomsWithMovies = await getUserRoomsWithMovies()
        }

        if (store.roomsWithMovies.length) {
          statusContextMenu.setItems(store.roomsWithMovies)
          statusContextMenu.open(statusButton.element)
        } else {
          statusEmptyMenu.openWithPrompt(statusButton.element)
        }
        return
      }

      if (!currentRoomId || isStatusSubmitting) return

      isStatusSubmitting = true
      statusButton.setLoading(true)
      state.actionsHovered = true

      const alreadyWatched = getMovieStatusInRoom(currentRoomId) === 'watched'
      const nextStatus: WatchStatus = alreadyWatched ? 'to_watch' : 'watched'

      try {
        if (!isMovieInRoom(currentRoomId)) {
          await addToWatchlist(props, currentRoomId)
        }

        const res = await updateMovieWatchStatus(
          currentRoomId,
          props.movieId,
          nextStatus,
          safeMediaType
        )
        const isNowWatched = res.item.status === 'watched'

        toast.success(
          isNowWatched
            ? `фильм «${res.item.title.toLowerCase()}» успешно просмотрен`
            : `фильм «${res.item.title.toLowerCase()}» успешно помечен как непросмотренный`
        )

        await syncRoomsState()
      } catch (err) {
        const message = err instanceof Error ? err.message.toLowerCase() : 'ошибка сети'
        toast.error(message, {
          title: 'ошибка выставления статуса'
        })
      } finally {
        isStatusSubmitting = false
        statusButton.setLoading(false)
        syncHoverWithCursor()
      }
    }
  })

  const favoritesButton = createIconButton({
    icon: getActionIcon(),
    size: 's',
    type: props.deleteOnly ? 'secondary' : 'primary',
    async onClick(event) {
      event?.preventDefault()
      event?.stopPropagation()

      if (hasContextMenu) {
        statusContextMenu.close()
        statusEmptyMenu.menu.close()

        const isOpening =
          !contextMenu.getIsOpened() && !favoritesEmptyMenu.menu.getIsOpened()

        if (!isOpening) {
          contextMenu.close()
          favoritesEmptyMenu.menu.close()
          syncHoverWithCursor()
          return
        }

        state.actionsHovered = true

        if (store.roomsWithMovies.length === 0) {
          store.roomsWithMovies = await getUserRoomsWithMovies()
        }

        if (store.roomsWithMovies.length) {
          contextMenu.setItems(store.roomsWithMovies)
          contextMenu.open(favoritesButton.element)
        } else {
          favoritesEmptyMenu.openWithPrompt(favoritesButton.element)
        }
        return
      }

      if (!currentRoomId || isFavoritesSubmitting) return
      isFavoritesSubmitting = true
      favoritesButton.setLoading(true)
      state.actionsHovered = true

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
        isFavoritesSubmitting = false
        favoritesButton.setLoading(false)
        syncHoverWithCursor()
      }
    }
  })

  contextMenu.setAnchor(favoritesButton.element)
  favoritesEmptyMenu.menu.setAnchor(favoritesButton.element)
  statusContextMenu.setAnchor(statusButton.element)
  statusEmptyMenu.menu.setAnchor(statusButton.element)

  function isAnyMenuOpened() {
    return (
      contextMenu.getIsOpened() ||
      statusContextMenu.getIsOpened() ||
      favoritesEmptyMenu.menu.getIsOpened() ||
      statusEmptyMenu.menu.getIsOpened()
    )
  }

  function syncHoverWithCursor() {
    if (isAnyMenuOpened() || isStatusSubmitting || isFavoritesSubmitting) {
      state.actionsHovered = true
      return
    }
    state.actionsHovered = movieCardEl.matches(':hover')
  }

  const unsubs: Array<() => void> = []

  if (!isDeleteOnly && !hasContextMenu) {
    unsubs.push(
      effect(() => {
        favoritesButton.setIcon(getActionIcon())
        favoritesButton.setType(isMovieInRoom(currentRoomId) ? 'secondary' : 'primary')
      })
    )
  }

  if (!hasContextMenu) {
    unsubs.push(
      effect(() => {
        const isWatched = getMovieStatusInRoom(currentRoomId) === 'watched'
        statusButton.setType(isWatched ? 'secondary' : 'primary')
        movieCardEl.classList.toggle('movie-card--watched', isWatched)
        if (getMovieStatusInRoom(currentRoomId) === 'watched') {
          cardWatchedBadge.style.display = 'block'
          console.log(cardWatchedBadge)
        }
      })
    )
  }

  unsubs.push(
    effect(() => {
      const menuOpened = isAnyMenuOpened()
      if (menuOpened) {
        state.actionsHovered = true
      } else if (
        !movieCardEl.matches(':hover') &&
        !isStatusSubmitting &&
        !isFavoritesSubmitting
      ) {
        state.actionsHovered = false
      }
    })
  )

  unsubs.push(
    effect(() => {
      cardActions.classList.toggle('movie-card__actions--hovered', state.actionsHovered)
      movieCardEl.classList.toggle('movie-card--hovered', state.actionsHovered)
    })
  )

  let preventNextCardClick = false

  movieCardEl.addEventListener(
    'pointerdown',
    () => {
      preventNextCardClick = isAnyMenuOpened()
    },
    true
  )

  movieCardEl.addEventListener('click', (event) => {
    if (preventNextCardClick || isAnyMenuOpened()) {
      preventNextCardClick = false
      event.preventDefault()
      event.stopPropagation()
    }
  })

  movieCardEl.addEventListener('mouseenter', () => {
    state.actionsHovered = true
  })

  movieCardEl.addEventListener('mouseleave', () => {
    if (isAnyMenuOpened() || isStatusSubmitting || isFavoritesSubmitting) {
      return
    }
    state.actionsHovered = false
  })

  if (!props.viewOnly) {
    cardActions.appendChild(favoritesButton.element)
    cardActions.appendChild(statusButton.element)
  }

  return movieCardEl
}
