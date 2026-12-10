import './MovieDetailsPage.scss'

import { getTMDBMovieDetails } from '@/api/films'
import {
  addToWatchlist,
  deleteMediaRatingInRoom,
  getRoomDetails,
  getRoomMediaRatings,
  getUserRoomsWithMovies,
  rateMediaInRoom,
  removeFromWatchlist
} from '@/api/rooms'
import type { RoomMemberRating, RoomWithMovies } from '@/api/rooms/types'
import { getTMDBTvShowDetails } from '@/api/tv'
import { MediaItem, TMDBCastItem, TMDBMediaDetails } from '@/api/types'
import plusSvg from '@/assets/icons/plus.svg?raw'
import { createButton } from '@/components/Button/Button'
import { createContextMenu } from '@/components/ContextMenu/ContextMenu'
import { createPoster } from '@/components/Image/Image'
import { createRoomModal } from '@/components/Modal/CreateRoomModal/CreateRoomModal'
import { createRatingPicker } from '@/components/RatingPicker/RatingPicker'
import { toast } from '@/components/Toast/Toast'
import { router } from '@/main'
import { store } from '@/state/store'
import { setCurrentBreadcrumb } from '@/utils/breadcrumbs'

import pageTemplate from './MovieDetailsPage.html?raw'

type MovieInfoField = readonly [key: keyof TMDBMediaDetails['data'], label: string]

const MOVIE_INFO_FIELDS = [
  ['releaseDate', 'дата выхода'],
  ['genres', 'жанры'],
  ['tagline', 'слоган'],
  ['directors', 'режиссер'],
  ['writers', 'сценарист'],
  ['producers', 'продюсер'],
  ['cinematographers', 'оператор'],
  ['editors', 'монтажер'],
  ['budgetUsd', 'бюджет'],
  ['runtimeMinutes', 'время']
] as const satisfies readonly MovieInfoField[]

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = pageTemplate

export function renderMovieDetailsPage() {
  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const posterContainerEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__poster-container'
  )!
  const pageTitleEl = pageRoot.querySelector<HTMLElement>('.page__title')!
  const pageActionEl = pageRoot.querySelector<HTMLElement>('.movie-details-page__action')!
  const pageOverviewEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__overview'
  )!
  const pageOriginalTitleEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__original-title'
  )!
  const pageInfoEl = pageRoot.querySelector<HTMLElement>('.movie-details-page__info')!
  const ratingEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__rating-container'
  )!
  const friendsEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__friends-ratings'
  )!
  const ratingMobileEl = pageRoot.querySelector<HTMLElement>(
    '.movie-details-page__rating-container--mobile'
  )!
  const castEl = pageRoot.querySelector<HTMLElement>('.movie-details-page__cast')!
  const breadcrumbsEl = pageRoot.querySelector<HTMLElement>('.breadcrumbs')!

  let contextMenuCleanup: (() => void) | null = null
  let contextMenuEmptyCleanup: (() => void) | null = null
  let isSubmitting = false

  function isMovieInRoom(roomId: number | null, movieId: number): boolean {
    if (!roomId) return false
    const targetRoom = store.roomsWithMovies.find((room) => room.id === roomId)
    return Boolean(targetRoom?.watchlist.some((movie) => movie.movieId === movieId))
  }

  function setMovieActions(movie: MediaItem) {
    const contextMenu = createContextMenu({
      width: 'anchor',
      renderItem(room: RoomWithMovies) {
        const inRoom = room.watchlist.some((m) => m.movieId === movie.movieId)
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
        const alreadyInRoom = isMovieInRoom(roomId, movie.movieId)

        isSubmitting = true
        contextMenu.setItemLoading(currentItem, true)

        try {
          const res = alreadyInRoom
            ? await removeFromWatchlist(roomId, movie.movieId)
            : await addToWatchlist(movie, roomId)

          toast.success(
            alreadyInRoom
              ? `фильм «${res.item.title.toLowerCase()}» успешно удален из списка комнаты «${roomName}»`
              : `фильм «${res.item.title.toLowerCase()}» успешно добавлен в список комнаты «${roomName}»`,
            { title: 'успех' }
          )

          store.roomsWithMovies = await getUserRoomsWithMovies()
          contextMenu.setItems(store.roomsWithMovies)
          contextMenu.open()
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

    const createModal = createRoomModal({})
    const createRoomBtn = createButton({
      text: 'Создать комнату',
      size: 's',
      width: '100%',
      type: 'primary',
      onClick(event) {
        event?.preventDefault()
        event?.stopPropagation()
        contextMenuEmpty.close()
        createModal.open()
      }
    })

    const contextMenuEmpty = createContextMenu({
      width: 'anchor',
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

    contextMenuCleanup = contextMenu.cleanup
    contextMenuEmptyCleanup = contextMenuEmpty.cleanup

    const addToRoomBtn = createButton({
      text: 'добавить в комнату',
      icon: plusSvg,
      async onClick(event) {
        event?.preventDefault()
        event?.stopPropagation()

        const isAnyOpen = contextMenu.getIsOpened() || contextMenuEmpty.getIsOpened()

        if (isAnyOpen) {
          contextMenu.close()
          contextMenuEmpty.close()
          return
        }

        store.roomsWithMovies = await getUserRoomsWithMovies()

        if (store.roomsWithMovies.length) {
          contextMenu.setItems(store.roomsWithMovies)
          contextMenu.open()
        } else {
          contextMenuEmpty.setItems([
            'для добавления фильма необходимо создать комнату',
            createRoomBtn.element
          ])
          contextMenuEmpty.open()
        }
      }
    })

    pageActionEl.appendChild(addToRoomBtn.element)
    pageActionEl.appendChild(contextMenu.element)
    pageActionEl.appendChild(contextMenuEmpty.element)
  }

  function setCast(cast: TMDBCastItem[]) {
    const fragment = document.createDocumentFragment()
    cast.forEach((actor) => {
      const actorLink = document.createElement('a')
      actorLink.classList.add('link', 'link__s', 'link__alternate')
      actorLink.textContent = actor.name
      fragment.appendChild(actorLink)
    })
    castEl.appendChild(fragment)
  }

  function handleNoneRating() {
    const friendsTitle = friendsEl.previousElementSibling as HTMLElement
    friendsEl.style.display = 'none'
    if (friendsTitle && friendsTitle?.matches('.movie-details-page__info-header')) {
      friendsTitle.style.display = 'none'
    }
  }

  function setFriendsRatings(friendsRatings: RoomMemberRating[]) {
    if (!friendsRatings.length) {
      handleNoneRating()
      return
    }
    const fragment = document.createDocumentFragment()
    friendsRatings.forEach((rating) => {
      const friendNameItemEl = document.createElement('div')
      friendNameItemEl.classList.add('movie-details-page__friends-ratings-item')

      const friendNameEl = document.createElement('p')
      friendNameEl.classList.add('movie-details-page__friends-ratings-item-name')
      friendNameEl.textContent = rating.username

      const friendRateEl = document.createElement('p')
      friendRateEl.classList.add('movie-details-page__friends-ratings-item-rate')
      friendRateEl.textContent = rating.rating.toFixed(1)

      friendNameItemEl.appendChild(friendNameEl)
      friendNameItemEl.appendChild(friendRateEl)
      fragment.appendChild(friendNameItemEl)
    })
    friendsEl.appendChild(fragment)
  }

  async function setRating(
    rating: number,
    votes: number,
    movieId: number,
    mediaType: 'movie' | 'tv'
  ) {
    let ratingRoot
    let ratingInnerContainer
    if (store.isMobile) {
      ratingRoot = ratingMobileEl
      ratingInnerContainer = document.createElement('div')
      ratingInnerContainer.classList.add('movie-details-page__rating-container-inner')
    } else {
      ratingRoot = ratingEl
    }

    const ratingTextEl = document.createElement('h3')
    ratingTextEl.classList.add('movie-details-page__rating')
    ratingTextEl.classList.toggle('movie-details-page__rating--mobile', store.isMobile)
    ratingTextEl.textContent = Number(rating.toString()).toFixed(1)
    ratingInnerContainer?.appendChild(ratingTextEl)

    const votesEl = document.createElement('p')
    votesEl.classList.add('movie-details-page__votes')
    votesEl.textContent = `${votes} оценок`
    ratingInnerContainer?.appendChild(votesEl)

    if (ratingInnerContainer) {
      ratingRoot.appendChild(ratingInnerContainer)
    } else {
      ratingRoot.appendChild(ratingTextEl)
      ratingRoot.appendChild(votesEl)
    }

    const roomId = parseInt(router.params.roomId, 10)
    if (!roomId) {
      handleNoneRating()
      return
    }
    try {
      const { ratings } = await getRoomMediaRatings(roomId, movieId, mediaType)
      if (!ratings) {
        return
      }
      const myCurrentRating = ratings.find(
        (rating) => rating.userId === store.user?.id
      )?.rating
      const friendsRatings = ratings.filter((rating) => rating.userId !== store.user?.id)
      setFriendsRatings(friendsRatings)

      const starRating = createRatingPicker({
        initialRating: myCurrentRating ?? 0,
        async onChange(rating) {
          starRating.setDisabled(true)
          try {
            if (rating === 0) {
              await deleteMediaRatingInRoom(roomId, movieId, mediaType)
              toast.success('Оценка удалена')
            } else {
              await rateMediaInRoom(roomId, { movieId, mediaType, rating })
              toast.success(`Оценка ${rating} из 10 сохранена`)
            }
          } catch {
            toast.error('Не удалось обновить оценку')
          } finally {
            starRating.setDisabled(false)
          }
        }
      })

      ratingRoot.appendChild(starRating.element)
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchMovieDetails() {
    let room

    if (roomId) {
      try {
        const roomDetails = await getRoomDetails(roomId)
        room = roomDetails.room
      } catch (err: unknown) {
        console.error(err instanceof Error ? err.message : err)
      }
    }
    router.setBreadcrumbs(breadcrumbsEl, room?.name)

    try {
      if (!store.roomsWithMovies) {
        store.roomsWithMovies = await getUserRoomsWithMovies()
      }
      const { success, data: movieDetails } = await getAction(movieId)
      if (!success) {
        throw new Error('попробуйте перезагрузить страницу')
      }

      setCurrentBreadcrumb(breadcrumbsEl, movieDetails.title.toLowerCase())

      const posterEl = createPoster({
        posterPath: movieDetails.posterPath,
        title: movieDetails.title,
        targetSize: 'w500'
      })

      setMovieActions({
        movieId: movieDetails.movieId,
        title: movieDetails.title,
        posterPath: movieDetails.posterPath ?? '',
        mediaType: movieDetails.mediaType,
        status: 'to_watch'
      })

      pageTitleEl.textContent = movieDetails.title
      pageOverviewEl.textContent = movieDetails.overview
      pageOriginalTitleEl.textContent = movieDetails.originalTitle
      posterContainerEl.appendChild(posterEl)
      setCast(movieDetails.cast)
      setRating(
        movieDetails.rating,
        movieDetails.votes,
        movieDetails.movieId,
        movieDetails.mediaType
      )
      setMovieInfo(movieDetails)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'ошибка сети', {
        title: 'ошибка загрузки данных о фильме'
      })
    }
  }

  function setMovieInfo(movieDetails: TMDBMediaDetails['data']) {
    const fragment = document.createDocumentFragment()
    MOVIE_INFO_FIELDS.forEach(([field, title]) => {
      const rowTitle = document.createElement('p')
      const rawValue = movieDetails[field]
      const fieldData = Array.isArray(rawValue)
        ? rawValue
            .map((v) =>
              typeof v === 'object' && v !== null && 'name' in v ? v.name : String(v)
            )
            .join(', ')
        : rawValue?.toString() || 'неизвестно'

      rowTitle.textContent = title

      const rowData = document.createElement('p')
      rowData.textContent = fieldData.toLowerCase()

      fragment.appendChild(rowTitle)
      fragment.appendChild(rowData)
    })
    pageInfoEl.appendChild(fragment)
  }

  const roomId = router.params.roomId ? parseInt(router.params.roomId, 10) : null
  const movieId = parseInt(router.params.movieId, 10)
  const getAction = router.query.has('tv') ? getTMDBTvShowDetails : getTMDBMovieDetails

  fetchMovieDetails()

  return {
    element: pageRoot,
    cleanup: () => {
      contextMenuCleanup?.()
      contextMenuEmptyCleanup?.()
    }
  }
}
