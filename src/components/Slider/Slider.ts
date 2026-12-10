import './Slider.scss'

import { MediaItem } from '@/api/types'
import { createMovieCard } from '@/components/MovieCard/MovieCard'
import { createSkeleton } from '@/components/Skeleton/Skeleton'
import { store } from '@/state/store'

import sliderTemplate from './Slider.html?raw'

export interface SliderProps {
  items?: MediaItem[] | null
  showContextMenu?: boolean
  deleteOnly?: boolean
}

const sliderTemplateEl = document.createElement('template')
sliderTemplateEl.innerHTML = sliderTemplate

export function createSlider(props: SliderProps) {
  const sliderEl = sliderTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const viewportEl = sliderEl.querySelector<HTMLElement>('.slider__viewport')!
  const trackEl = sliderEl.querySelector<HTMLElement>('.slider__track')!
  const prevBtn = sliderEl.querySelector<HTMLButtonElement>('.slider__arrow--prev')!
  const nextBtn = sliderEl.querySelector<HTMLButtonElement>('.slider__arrow--next')!

  const showContextMenu = props.showContextMenu ?? true
  const deleteOnly = props.deleteOnly ?? false

  function getVisibleCardsCount(): number {
    const raw = getComputedStyle(sliderEl).getPropertyValue('--visible-cards').trim()
    const count = parseInt(raw, 10)
    return Number.isFinite(count) && count > 0 ? count : 4
  }

  function updateArrowsState() {
    const maxScrollLeft = viewportEl.scrollWidth - viewportEl.clientWidth
    if (maxScrollLeft <= 2) {
      prevBtn.disabled = true
      nextBtn.disabled = true
      return
    }

    prevBtn.disabled = viewportEl.scrollLeft <= 2
    nextBtn.disabled = viewportEl.scrollLeft >= maxScrollLeft - 2
  }

  function scrollByPage(direction: -1 | 1) {
    const slides = Array.from(trackEl.querySelectorAll<HTMLElement>('.slider__slide'))
    if (!slides.length) return

    const visibleCount = getVisibleCardsCount()
    const currentScroll = viewportEl.scrollLeft
    const padX =
      parseFloat(getComputedStyle(sliderEl).getPropertyValue('--viewport-pad-x')) || 24

    let currentIndex = 0
    for (let i = 0; i < slides.length; i++) {
      if (slides[i].offsetLeft - padX >= currentScroll - 4) {
        currentIndex = i
        break
      }
    }

    const maxIndex = Math.max(0, slides.length - visibleCount)
    const targetIndex = Math.min(
      maxIndex,
      Math.max(0, currentIndex + direction * visibleCount)
    )

    const maxScrollLeft = viewportEl.scrollWidth - viewportEl.clientWidth
    const targetLeft =
      targetIndex >= maxIndex ? maxScrollLeft : slides[targetIndex].offsetLeft - padX

    viewportEl.scrollTo({
      left: targetLeft,
      behavior: 'smooth'
    })
  }

  function showSkeletons() {
    trackEl.innerHTML = ''
    const count = getVisibleCardsCount()
    const baseSkeleton = createSkeleton({ height: store.isMobile ? '105px' : '550px' })

    const fragment = document.createDocumentFragment()
    for (let i = 0; i < count; i++) {
      const slide = document.createElement('div')
      slide.className = 'slider__slide'
      slide.appendChild(baseSkeleton.cloneNode(true))
      fragment.appendChild(slide)
    }

    trackEl.appendChild(fragment)
    updateArrowsState()
  }

  function setItems(items: MediaItem[]) {
    trackEl.innerHTML = ''

    if (!items || items.length === 0) {
      sliderEl.style.display = 'none'
      return
    }

    sliderEl.style.display = 'flex'
    const fragment = document.createDocumentFragment()

    for (const movieItem of items) {
      const slide = document.createElement('div')
      slide.className = 'slider__slide'

      const card = createMovieCard({
        ...movieItem,
        showContextMenu,
        deleteOnly
      })

      slide.appendChild(card)
      fragment.appendChild(slide)
    }

    trackEl.appendChild(fragment)
    viewportEl.scrollLeft = 0
    requestAnimationFrame(updateArrowsState)
  }

  const handlePrevClick = () => scrollByPage(-1)
  const handleNextClick = () => scrollByPage(1)

  prevBtn?.addEventListener('click', handlePrevClick)
  nextBtn?.addEventListener('click', handleNextClick)
  viewportEl.addEventListener('scroll', updateArrowsState, { passive: true })

  const resizeObserver = new ResizeObserver(() => {
    updateArrowsState()
  })
  resizeObserver.observe(viewportEl)

  if (props.items) {
    setItems(props.items)
  } else {
    showSkeletons()
  }

  return {
    element: sliderEl,
    setItems,
    showSkeletons,
    cleanup() {
      prevBtn.removeEventListener('click', handlePrevClick)
      nextBtn.removeEventListener('click', handleNextClick)
      viewportEl.removeEventListener('scroll', updateArrowsState)
      resizeObserver.disconnect()
    }
  }
}
