import './RoomDetailsPage.scss'

import {
  deleteRoom,
  getRoomDetails,
  getUserRoomsWithMovies,
  leaveRoom
} from '@/api/rooms'
import { RoomWithMovies } from '@/api/rooms/types'
import deleteSvg from '@/assets/icons/close.svg?raw'
import copySvg from '@/assets/icons/copy.svg?raw'
import leaveSvg from '@/assets/icons/leave.svg?raw'
import plusSvg from '@/assets/icons/plus.svg?raw'
import { createButton } from '@/components/Button/Button'
import { createIconButton } from '@/components/IconButton/IconButton'
import { createInputField } from '@/components/Input/Input'
import { createConfirmModal } from '@/components/Modal/ConfirmModal/ConfirmModal'
import { createMovieCard } from '@/components/MovieCard/MovieCard'
import { createSkeleton } from '@/components/Skeleton/Skeleton'
import { toast } from '@/components/Toast/Toast'
import { router } from '@/main'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { setCurrentBreadcrumb } from '@/utils/breadcrumbs'
import { debounce } from '@/utils/debounce'

import pageTemplate from './RoomDetailsPage.html?raw'

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = pageTemplate

export function renderRoomDetailsPage() {
  const unsubs: Array<() => void> = []
  let abortController: AbortController | null = null
  let isUnmounted = false

  const roomId = parseInt(router.params.roomId, 10)

  const state = reactive({
    room: store.roomsWithMovies.find((room) => room.id === roomId),
    isRoomOwner: false
  })

  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const pageTitleEl = pageRoot.querySelector<HTMLElement>('.page__title')!
  const roomActionsEl = pageRoot.querySelector<HTMLElement>(
    '.room-details-page__actions'
  )!
  const pageWatchlistEl = pageRoot.querySelector<HTMLElement>(
    '.room-details-page__watchlist'
  )!
  const pageFiltersEl = pageRoot.querySelector<HTMLElement>(
    '.room-details-page__filters'
  )!
  const pageEmptyEl = pageRoot.querySelector<HTMLElement>('.room-details-page__empty')!
  const pageEmptyTextEl = pageEmptyEl.querySelector<HTMLElement>(
    '.room-details-page__empty-text'
  )!
  const breadcrumbsEl = pageRoot.querySelector<HTMLElement>('.breadcrumbs')!

  router.setBreadcrumbs(breadcrumbsEl)

  const skeleton = createSkeleton({ height: store.isMobile ? '106px' : '500px' })

  function showSkeletons() {
    pageEmptyEl.style.display = 'none'
    pageWatchlistEl.style.display = 'grid'
    const count = store.isMobile ? 2 : 4
    const fragment = document.createDocumentFragment()
    for (let i = 0; i < count; i++) {
      fragment.appendChild(skeleton.cloneNode(true))
    }
    pageWatchlistEl.innerHTML = ''
    pageWatchlistEl.appendChild(fragment)
  }

  async function setWatchList(query: string = '', syncGlobalRooms = false) {
    abortController?.abort()
    abortController = new AbortController()

    showSkeletons()

    try {
      const roomDetailsData = await getRoomDetails(roomId, query)
      if (isUnmounted) return

      state.room = roomDetailsData.room as RoomWithMovies
      const roomWatchlist = roomDetailsData.watchlist

      if (roomWatchlist.length > 0) {
        pageWatchlistEl.innerHTML = ''
        pageWatchlistEl.style.display = 'grid'
        pageEmptyEl.style.display = 'none'

        const fragment = document.createDocumentFragment()
        roomWatchlist.forEach((movie) => {
          const movieCard = createMovieCard({
            ...movie,
            deleteOnly: true,
            async onRoomDelete() {
              const currentQuery =
                searchField.element.querySelector('input')?.value.trim() ?? ''
              await setWatchList(currentQuery, true)
            }
          })
          fragment.appendChild(movieCard)
        })
        pageWatchlistEl.appendChild(fragment)
      } else {
        pageWatchlistEl.style.display = 'none'
        pageEmptyEl.style.display = 'flex'
        pageEmptyTextEl.textContent =
          query.length > 0
            ? `по запросу «${query}» ничего не найдено`
            : 'в этой комнате пока нет фильмов'
      }

      if (syncGlobalRooms) {
        getUserRoomsWithMovies()
          .then((rooms) => {
            if (!isUnmounted) store.roomsWithMovies = rooms
          })
          .catch(() => {})
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (isUnmounted) return

      pageWatchlistEl.innerHTML = ''
      toast.error(err instanceof Error ? err.message.toLowerCase() : 'ошибка сети', {
        title: 'ошибка при загрузке комнаты'
      })
    } finally {
      abortController = null
    }
  }

  const leaveBtn = createIconButton({
    icon: state.isRoomOwner ? deleteSvg : leaveSvg,
    size: 'm',
    type: 'secondary',
    onClick() {
      const confirmModal = createConfirmModal({
        title: state.isRoomOwner
          ? 'вы уверены что хотите удалить комнату?'
          : 'вы уверены что хотите выйти из комнаты?',
        confirmText: state.isRoomOwner ? 'удалить' : 'выйти',
        size: store.isMobile ? 'm' : 'l',
        async onConfirm() {
          try {
            if (state.isRoomOwner) {
              await deleteRoom(roomId)
            } else {
              await leaveRoom(roomId)
            }
            router.navigate('/rooms?my')
          } catch (err) {
            toast.error(
              err instanceof Error ? err?.message : 'не удалось выйти из комнаты',
              {
                title: 'ошибка'
              }
            )
          }
        }
      })
      confirmModal.open()
    }
  })

  unsubs.push(
    effect(() => {
      if (!state.room) return

      state.isRoomOwner = store.user?.id === state.room.createdBy
      pageTitleEl.textContent = state.room.name
      setCurrentBreadcrumb(breadcrumbsEl, `комната «${state.room.name.toLowerCase()}»`)
      leaveBtn.setIcon(state.isRoomOwner ? deleteSvg : leaveSvg)
    })
  )

  const handleSearch = debounce((query: string) => {
    setWatchList(query)
  }, 400)

  const searchField = createInputField({
    label: 'Название',
    name: 'search',
    placeholder: 'Введите название фильма',
    required: false,
    type: 'text',
    onInput(value) {
      showSkeletons()
      handleSearch(value.trim())
    }
  })

  const copyBtn = createIconButton({
    icon: copySvg,
    size: 'm',
    type: 'primary',
    async onClick() {
      if (state.room?.code) {
        await navigator.clipboard.writeText(state.room.code)
        toast.success('код скопирован')
      }
    }
  })

  const toMoviesCatalogBtn = createButton({
    text: 'добавить фильм',
    size: 'm',
    type: 'outlined',
    icon: plusSvg,
    onClick: () => {
      router.navigate(`/rooms/${roomId}/movies`)
    }
  })

  const toMoviesCatalogIconBtn = createIconButton({
    size: 'm',
    type: 'outlined',
    icon: plusSvg,
    onClick: () => {
      router.navigate(`/rooms/${roomId}/movies`)
    }
  })

  roomActionsEl.appendChild(copyBtn.element)
  roomActionsEl.appendChild(leaveBtn.element)
  pageFiltersEl.appendChild(searchField.element)

  unsubs.push(
    effect(() => {
      if (store.isMobile) {
        toMoviesCatalogBtn.element.remove()
        pageFiltersEl.appendChild(toMoviesCatalogIconBtn.element)
      } else {
        toMoviesCatalogIconBtn.element.remove()
        pageFiltersEl.appendChild(toMoviesCatalogBtn.element)
      }
    })
  )

  setWatchList()

  return {
    element: pageRoot,
    cleanup: () => {
      isUnmounted = true
      abortController?.abort()
      unsubs.forEach((unsub) => unsub())
      handleSearch.cancel()
    }
  }
}
