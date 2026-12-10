import './RoomsPage.scss'

import { getJoinedRoomsList, getRoomsList } from '@/api/rooms'
import type { Room } from '@/api/rooms/types'
import joinSvg from '@/assets/icons/join.svg?raw'
import plusSvg from '@/assets/icons/plus.svg?raw'
import { createButton } from '@/components/Button/Button'
import { createIconButton } from '@/components/IconButton/IconButton'
import { createInputField } from '@/components/Input/Input'
import { createRoomModal } from '@/components/Modal/CreateRoomModal/CreateRoomModal'
import { createJoinRoomModal } from '@/components/Modal/JoinRoomModal/JoinRoomModal'
import { createRoomCard } from '@/components/RoomCard/RoomCard'
import { createSkeleton } from '@/components/Skeleton/Skeleton'
import { createTab } from '@/components/Tab/Tab'
import { toast } from '@/components/Toast/Toast'
import { router } from '@/main'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { debounce } from '@/utils/debounce'

import roomsPageTemplate from './RoomsPage.html?raw'

interface RoomsPageProps {
  isMocked?: boolean
}

export const MOCKED_ROOMS: Room[] = [
  {
    code: 'mocked-code-1',
    createdAt: new Date().toLocaleDateString(),
    createdBy: 1,
    id: 1,
    name: 'Комната 1',
    membersCount: 0,
    moviesCount: 0
  },
  {
    code: 'mocked-code-2',
    createdAt: new Date().toLocaleDateString(),
    createdBy: 1,
    id: 2,
    name: 'Комната 2',
    membersCount: 0,
    moviesCount: 0
  },
  {
    code: 'mocked-code-3',
    createdAt: new Date().toLocaleDateString(),
    createdBy: 1,
    id: 3,
    name: 'Комната 3',
    membersCount: 0,
    moviesCount: 0
  }
]

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = roomsPageTemplate

export function renderRoomsPage(props: RoomsPageProps) {
  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const pageHeaderEl = pageRoot.querySelector<HTMLElement>('.page__header')!
  const roomsListEl = pageRoot.querySelector<HTMLElement>('.rooms-page__list')!
  const tabsEl = pageRoot.querySelector<HTMLElement>('.rooms-page__tabs')!
  const roomsListFiltersEl = pageRoot.querySelector<HTMLElement>('.rooms-page__filters')!
  const roomsListEmptyEl = pageRoot.querySelector<HTMLElement>('.rooms-page__empty')!
  const pageListEmptyTitleEl = pageRoot.querySelector<HTMLElement>(
    '.rooms-page__empty-text'
  )!

  const defaultEmptyText = pageListEmptyTitleEl.textContent ?? ''
  let abortController: AbortController | null = null
  let isUnmounted = false

  const state = reactive({
    activeTab: 'my' as 'my' | 'joined',
    query: '',
    getRooms: getRoomsList
  })

  function showSkeletons(count = 3) {
    roomsListEmptyEl.style.display = 'none'
    roomsListEl.innerHTML = ''
    const fragment = document.createDocumentFragment()
    for (let i = 0; i < count; i++) {
      fragment.appendChild(createSkeleton({ height: store.isMobile ? '106px' : '134px' }))
    }
    roomsListEl.appendChild(fragment)
  }

  function renderList(rooms: Room[], query: string) {
    roomsListEl.innerHTML = ''

    if (rooms.length === 0) {
      roomsListEmptyEl.style.display = 'flex'
      pageListEmptyTitleEl.textContent = query
        ? `не удалось найти комнаты по запросу «${query}»`
        : defaultEmptyText
      return
    }

    roomsListEmptyEl.style.display = 'none'
    const fragment = document.createDocumentFragment()
    for (const room of rooms) {
      fragment.appendChild(
        createRoomCard({
          ...room,
          isRoomOwner: store.user?.id === room.createdBy,
          async onRoomAction() {
            await fetchRooms(state.query)
          }
        })
      )
    }
    roomsListEl.appendChild(fragment)
  }

  async function fetchRooms(query: string = state.query) {
    if (props.isMocked) {
      renderList(MOCKED_ROOMS, query)
      return
    }

    if (abortController) {
      abortController.abort()
    }
    abortController = new AbortController()

    showSkeletons(3)

    try {
      const { rooms } = await state.getRooms(query, { signal: abortController.signal })
      if (isUnmounted) return

      store.rooms = rooms
      setTimeout(() => {
        if (isUnmounted) return
        renderList(rooms, query)
      }, 200)
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      if (isUnmounted) return

      roomsListEl.innerHTML = ''
      roomsListEmptyEl.style.display = 'flex'
      toast.error(err instanceof Error ? err.message : 'Ошибка сети', {
        title: 'Не удалось загрузить список комнат'
      })
    } finally {
      abortController = null
    }
  }

  const selfTab = createTab({
    text: 'мои комнаты',
    size: store.isMobile ? 's' : 'm',
    href: '/rooms?my',
    type: 'button'
  })
  const joinedTab = createTab({
    text: 'я участвую',
    size: store.isMobile ? 's' : 'm',
    href: '/rooms?joined',
    type: 'button'
  })
  tabsEl.appendChild(selfTab.element)
  tabsEl.appendChild(joinedTab.element)

  const handleSearch = debounce((query: string) => {
    state.query = query
    fetchRooms(query)
  }, 300)

  const searchField = createInputField({
    label: 'Название',
    name: 'search',
    placeholder: 'Введите название комнаты',
    required: false,
    type: 'text',
    onInput(value) {
      handleSearch(value.trim())
    }
  })
  searchField.element.classList.add('rooms-page__search-field')

  const joinRoomModal = createJoinRoomModal()
  const joinRoomBtn = createIconButton({
    icon: joinSvg,
    size: 'm',
    type: 'primary',
    onClick() {
      joinRoomModal.open()
    }
  })

  const createModal = createRoomModal({
    redirect: true
  })
  const createBtn = createButton({
    text: 'Создать комнату',
    size: 'm',
    width: 'fit-content',
    type: 'outlined',
    onClick: () => createModal.open()
  })
  const createBtnIcon = createIconButton({
    icon: plusSvg,
    size: 'm',
    type: 'outlined',
    onClick: () => createModal.open()
  })
  createBtnIcon.element.classList.add('rooms-page__create-btn')
  createBtn.element.classList.add('rooms-page__create-btn')

  roomsListFiltersEl.appendChild(tabsEl)
  roomsListFiltersEl.appendChild(searchField.element)
  pageHeaderEl.appendChild(joinRoomBtn.element)

  const mobileEffect = effect(() => {
    if (store.isMobile) {
      createBtn.element.remove()
      roomsListFiltersEl.appendChild(createBtnIcon.element)
    } else {
      createBtnIcon.element.remove()
      roomsListFiltersEl.appendChild(createBtn.element)
    }
  })

  let isFirstRun = true
  const pathCleanup = effect(() => {
    const path = router.currentRoute
    if (!path) return

    const nextTab = router.query.has('joined') ? 'joined' : 'my'

    selfTab.toggleActive(nextTab === 'my')
    joinedTab.toggleActive(nextTab === 'joined')

    if (isFirstRun || state.activeTab !== nextTab) {
      isFirstRun = false
      state.activeTab = nextTab
      state.getRooms = nextTab === 'my' ? getRoomsList : getJoinedRoomsList
      fetchRooms(state.query)
    }
  })

  return {
    element: pageRoot,
    cleanup() {
      isUnmounted = true
      if (abortController) {
        abortController.abort()
      }
      handleSearch.cancel()
      pathCleanup()
      mobileEffect()
      selfTab.cleanup()
      joinedTab.cleanup()
    }
  }
}
