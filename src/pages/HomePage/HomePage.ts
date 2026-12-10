import './HomePage.scss'

import { getRoomRecommendations, getUserRoomsWithMovies } from '@/api/rooms'
import { Room } from '@/api/rooms/types'
import { MediaItem } from '@/api/types'
import { createSlider } from '@/components/Slider/Slider'
import { store } from '@/state/store'

import pageTemplate from './HomePage.html?raw'

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = pageTemplate

export function renderHomePage() {
  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const pageEmptyEl = pageRoot.querySelector<HTMLElement>('.home-page__empty')!

  const slidersCleanup: Array<() => void> = []

  function renderRoomRecommendations(
    recommendationsList: {
      room: Room | null
      results: MediaItem[] | null
    }[]
  ) {
    const fragment = document.createDocumentFragment()
    const skeletonContainer = document.createElement('div')
    let container = !recommendationsList[0].results ? skeletonContainer : fragment

    if (!recommendationsList[0].results) {
      container = container as HTMLDivElement
    }

    for (const { room, results } of recommendationsList) {
      if (!results?.length && results !== null) continue

      const roomSection = document.createElement('section')
      roomSection.classList.add('home-page__room-recommendations-container')

      const roomSectionHeader = document.createElement('h3')
      roomSectionHeader.classList.add('home-page__room-name')
      roomSectionHeader.textContent = room
        ? `рекомендации для «${room.name.toLowerCase()}»`
        : 'рекомендации'

      const slider = createSlider({
        items: results ?? null
      })
      slidersCleanup.push(slider.cleanup)

      roomSection.appendChild(roomSectionHeader)
      roomSection.appendChild(slider.element)
      container.appendChild(roomSection)
    }

    return container
  }

  async function _getRoomsRecommendations() {
    const skeletonSlider = renderRoomRecommendations([
      { room: null, results: null }
    ]) as HTMLDivElement
    pageRoot.appendChild(skeletonSlider)
    store.roomsWithMovies = await getUserRoomsWithMovies()
    if (!store.roomsWithMovies.length) {
      return
    }

    const roomsWithWatchlist = store.roomsWithMovies.filter(
      (room) => room.watchlist.length > 0
    )
    if (!roomsWithWatchlist.length) {
      skeletonSlider.remove()
      pageEmptyEl.style.display = 'flex'
      return
    }
    pageEmptyEl.style.display = 'none'

    const recommendationsList = await Promise.all(
      roomsWithWatchlist.map(async (room) => {
        const recommendations = await getRoomRecommendations(room.id)
        return { room, results: recommendations.results }
      })
    )
    skeletonSlider.remove()

    const container = renderRoomRecommendations(recommendationsList)
    pageRoot.appendChild(container)
  }

  _getRoomsRecommendations()

  return {
    element: pageRoot,
    cleanup() {
      slidersCleanup.forEach((fn) => fn())
    }
  }
}
