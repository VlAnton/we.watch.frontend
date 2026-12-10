import './MoviesPage.scss'

import { getMovies } from '@/api/films'
import { getMedia } from '@/api/media'
import { getUserRoomsWithMovies } from '@/api/rooms'
import { getTvShows } from '@/api/tv'
import { MediaItem, TMDBSearchResponse } from '@/api/types'
import { createInputField } from '@/components/Input/Input'
import { createMovieCard } from '@/components/MovieCard/MovieCard'
import { createSkeleton } from '@/components/Skeleton/Skeleton'
import { createTab } from '@/components/Tab/Tab'
import { toast } from '@/components/Toast/Toast'
import { router } from '@/main'
import { effect, reactive } from '@/state/reactivity'
import { store } from '@/state/store'
import { setCurrentBreadcrumb } from '@/utils/breadcrumbs'
import { debounce } from '@/utils/debounce'

import pageTemplate from './MoviesPage.html?raw'

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = pageTemplate

type SearchFn = (
  query: string,
  page: number,
  options?: { signal?: AbortSignal }
) => Promise<TMDBSearchResponse<MediaItem>>

interface MoviesPageState {
  movies: MediaItem[]
  query: string
  page: number
  totalPages: number
  isInitialLoading: boolean
  isMoreLoading: boolean
  getMedia: SearchFn
}

// 1. Функция теперь синхронная — роутер сразу рендерит каркас со скелетонами
export function renderMoviesPage() {
  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const pageTitleEl = pageRoot.querySelector<HTMLElement>('.page__title')!
  const moviesListEl = pageRoot.querySelector<HTMLElement>('.movies-page__watchlist')!
  const pageFiltersEl = pageRoot.querySelector<HTMLElement>('.movies-page__filters')!
  const pageTabsEl = pageRoot.querySelector<HTMLElement>('.movies-page__tabs')!
  const pageEmptyEl = pageRoot.querySelector<HTMLElement>('.movies-page__empty')!
  const pageEmptyTextEl = pageEmptyEl.querySelector<HTMLElement>(
    '.movies-page__empty-text'
  )!
  const sentinelEl = pageRoot.querySelector<HTMLElement>('.movies-page__sentinel')!
  const breadcrumbsEl = pageRoot.querySelector<HTMLElement>('.breadcrumbs')!

  const currentRoomId = router.params.roomId ? parseInt(router.params.roomId, 10) : null
  const basePath = currentRoomId ? `/rooms/${currentRoomId}/movies` : '/movies'

  const state = reactive<MoviesPageState>({
    movies: [],
    query: '',
    page: 1,
    totalPages: 1,
    isInitialLoading: true,
    isMoreLoading: false,
    getMedia
  })

  const baseSkeleton = createSkeleton({ height: store.isMobile ? '106px' : '500px' })

  const unsubs: Array<() => void> = []
  let abortController: AbortController | null = null
  let isUnmounted = false

  getUserRoomsWithMovies()
    .then((rooms) => {
      if (!isUnmounted) {
        store.roomsWithMovies = rooms
      }
    })
    .catch(() => {
      toast.error('ошибка загрузки комнат')
    })

  function appendMoviesToDom(items: MediaItem[], clearBefore = false) {
    if (clearBefore) {
      moviesListEl.innerHTML = ''
    }

    const fragment = document.createDocumentFragment()
    for (const movieItem of items) {
      const card = createMovieCard({
        ...movieItem,
        deleteOnly:
          !!currentRoomId && !router.currentRoute?.split('?')[0].endsWith('/movies'),
        showContextMenu: !currentRoomId
      })

      fragment.appendChild(card)
    }

    moviesListEl.appendChild(fragment)
  }

  async function fetchMovies(isNewQuery = false) {
    if (
      !isNewQuery &&
      (state.isMoreLoading || state.isInitialLoading || state.page > state.totalPages)
    ) {
      return
    }

    abortController?.abort()
    abortController = new AbortController()

    if (isNewQuery) {
      state.page = 1
      state.movies = []
      state.isInitialLoading = true
    } else {
      state.isMoreLoading = true
    }

    try {
      const data = await state.getMedia(state.query, state.page, {
        signal: abortController.signal
      })

      if (isUnmounted) return

      const results = data.results ?? []
      state.totalPages = data.total_pages || 1

      if (!results.length) {
        pageEmptyTextEl.textContent = `по запросу «${state.query}» ничего не найдено`
      }

      if (isNewQuery) {
        state.movies = results
        state.isInitialLoading = false
        if (results.length > 0) {
          appendMoviesToDom(results, true)
        }
      } else {
        state.movies.push(...results)
        appendMoviesToDom(results, false)
      }

      state.page++
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (isUnmounted) return

      state.isInitialLoading = false
      toast.error(err instanceof Error ? err.message : 'Ошибка сети', {
        title: 'Ошибка при загрузке списка фильмов'
      })
    } finally {
      state.isMoreLoading = false
      abortController = null
    }
  }

  unsubs.push(
    effect(() => {
      if (!currentRoomId) {
        pageTitleEl.textContent = 'поиск фильмов'
        breadcrumbsEl.style.display = 'none'
        return
      }

      const currentRoom = store.roomsWithMovies.find((r) => r.id === currentRoomId)
      pageTitleEl.textContent = currentRoom
        ? `поиск фильмов для комнаты «${currentRoom.name.toLowerCase()}»`
        : 'поиск фильмов'

      breadcrumbsEl.style.display = 'flex'

      router.setBreadcrumbs(breadcrumbsEl, currentRoom?.name)
      setCurrentBreadcrumb(breadcrumbsEl, 'каталог фильмов')
    })
  )

  unsubs.push(
    effect(() => {
      if (state.isInitialLoading) {
        pageEmptyEl.style.display = 'none'
        moviesListEl.style.display = 'grid'
        moviesListEl.innerHTML = ''

        const skeletonCount = store.isMobile ? 2 : 4
        const fragment = document.createDocumentFragment()
        for (let i = 0; i < skeletonCount; i++) {
          fragment.appendChild(baseSkeleton.cloneNode(true))
        }
        moviesListEl.appendChild(fragment)
        return
      }

      if (state.movies.length === 0) {
        moviesListEl.style.display = 'none'
        pageEmptyEl.style.display = 'flex'
      } else {
        moviesListEl.style.display = 'grid'
        pageEmptyEl.style.display = 'none'
      }
    })
  )

  unsubs.push(
    effect(() => {
      const hasMore = state.page <= state.totalPages
      const showSentinel = !state.isInitialLoading && state.movies.length > 0 && hasMore
      sentinelEl.style.display = showSentinel ? 'flex' : 'none'
    })
  )

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        fetchMovies(false)
      }
    },
    { root: null, rootMargin: '250px', threshold: 0 }
  )
  observer.observe(sentinelEl)

  const moviesTab = createTab({
    href: `${basePath}?movies`,
    size: store.isMobile ? 's' : 'm',
    type: 'button',
    text: 'фильмы',
    width: store.isMobile ? 'fit-content' : '100px'
  })
  const tvTab = createTab({
    href: `${basePath}?tv`,
    size: store.isMobile ? 's' : 'm',
    type: 'button',
    text: 'сериалы',
    width: store.isMobile ? 'fit-content' : '100px'
  })
  const allTab = createTab({
    href: `${basePath}?all`,
    size: store.isMobile ? 's' : 'm',
    type: 'button',
    text: 'всё',
    width: store.isMobile ? 'fit-content' : '100px'
  })

  const tabs = [
    { instance: moviesTab, key: 'movies', fetcher: getMovies },
    { instance: tvTab, key: 'tv', fetcher: getTvShows },
    { instance: allTab, key: 'all', fetcher: getMedia }
  ]

  let currentTabKey: string | null = null

  unsubs.push(
    effect(() => {
      const currentUrl = router.currentRoute
      if (!currentUrl) return

      const search = currentUrl.split('?')[1] ?? ''
      const activeTab = tabs.find((t) => search.split('&').includes(t.key)) ?? tabs[2]

      tabs.forEach((tab) => {
        tab.instance.toggleActive(tab.key === activeTab.key)
      })

      if (currentTabKey !== activeTab.key) {
        currentTabKey = activeTab.key
        state.getMedia = activeTab.fetcher
        fetchMovies(true)
      }
    })
  )

  pageTabsEl.appendChild(moviesTab.element)
  pageTabsEl.appendChild(tvTab.element)
  pageTabsEl.appendChild(allTab.element)

  const handleSearch = debounce((value: string) => {
    state.query = value.trim()
    fetchMovies(true)
  }, 400)

  const searchField = createInputField({
    label: 'Название',
    name: 'search',
    placeholder: 'Введите название фильма',
    required: false,
    type: 'text',
    onInput: handleSearch
  })
  searchField.element.classList.add('movies-page__search')
  pageFiltersEl.appendChild(searchField.element)

  return {
    element: pageRoot,
    cleanup: () => {
      isUnmounted = true
      observer.disconnect()
      abortController?.abort()
      unsubs.forEach((unsub) => unsub())
      tabs.forEach((tab) => tab.instance.cleanup())
      handleSearch.cancel()
    }
  }
}
