import './HomePage.scss'

import { getRoomRecommendations, getUserRoomsWithMovies } from '@/api/rooms'
import { createSlider } from '@/components/Slider/Slider'
import { store } from '@/state/store'

import pageTemplate from './HomePage.html?raw'

const pageTemplateEl = document.createElement('template')
pageTemplateEl.innerHTML = pageTemplate

export async function renderHomePage() {
  const pageRoot = pageTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const slidersCleanup: Array<() => void> = []

  async function getRoomsRecommendations() {
    store.roomsWithMovies = await getUserRoomsWithMovies()
    if (!store.roomsWithMovies.length) {
      return
    }

    const roomsWithWatchlist = store.roomsWithMovies.filter(
      (room) => room.watchlist.length > 0
    )
    if (!roomsWithWatchlist.length) {
      return
    }

    // Ждём завершения всех запросов параллельно
    const recommendationsList = await Promise.all(
      roomsWithWatchlist.map(async (room) => {
        const recommendations = await getRoomRecommendations(room.id)
        return { room, results: recommendations.results }
      })
    )

    const fragment = document.createDocumentFragment()

    for (const { room, results } of recommendationsList) {
      if (!results.length) continue

      const roomSection = document.createElement('section')
      roomSection.classList.add('home-page__room-recommendations-container')

      const roomSectionHeader = document.createElement('h3')
      roomSectionHeader.classList.add('home-page__room-name')
      roomSectionHeader.textContent = `рекомендации для «${room.name.toLowerCase()}»`

      const slider = createSlider({
        items: results
      })
      slidersCleanup.push(slider.cleanup)

      roomSection.appendChild(roomSectionHeader)
      roomSection.appendChild(slider.element)
      fragment.appendChild(roomSection)
    }

    pageRoot.appendChild(fragment)
  }

  await getRoomsRecommendations()

  return {
    element: pageRoot,
    cleanup() {
      slidersCleanup.forEach((fn) => fn())
    }
  }
}
