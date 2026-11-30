import './RatingPicker.scss'

import starSvg from '@/assets/icons/star.svg?raw'
import { parseSvg } from '@/utils/svg'

import templateHtml from './RatingPicker.html?raw'

export interface StarRatingProps {
  initialRating?: number
  maxStars?: number
  disabled?: boolean
  onChange?: (rating: number) => void | Promise<void>
}

export interface StarRatingInstance {
  element: HTMLElement
  setRating: (rating: number) => void
  getRating: () => number
  setDisabled: (disabled: boolean) => void
}

const templateEl = document.createElement('template')
templateEl.innerHTML = templateHtml

export function createRatingPicker({
  initialRating = 0,
  maxStars = 10,
  disabled = false,
  onChange
}: StarRatingProps = {}): StarRatingInstance {
  const root = templateEl.content.firstElementChild!.cloneNode(true) as HTMLElement
  const starsContainer = root.querySelector<HTMLElement>('.star-rating__stars')!

  let currentRating = Math.max(0, Math.min(maxStars, initialRating))
  let hoveredRating = 0
  let isDisabled = disabled

  const starButtons: HTMLButtonElement[] = []

  function renderStars() {
    starButtons.forEach((btn, index) => {
      const starValue = index + 1
      btn.disabled = isDisabled

      const isFilled = starValue <= currentRating
      const isHovered =
        !isDisabled && hoveredRating > 0 && starValue <= hoveredRating && !isFilled

      btn.classList.toggle('star-rating__star--filled', isFilled)
      btn.classList.toggle('star-rating__star--hovered', isHovered)
      btn.setAttribute('aria-checked', String(starValue === currentRating))
    })
  }

  const fragment = document.createDocumentFragment()

  for (let i = 1; i <= maxStars; i++) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'star-rating__star'
    btn.setAttribute('role', 'radio')
    btn.setAttribute('aria-label', `Оценка ${i} из ${maxStars}`)
    btn.dataset.value = String(i)

    const svgNode = parseSvg(starSvg)
    btn.appendChild(svgNode)

    btn.addEventListener('mouseenter', () => {
      if (isDisabled) return
      hoveredRating = i
      renderStars()
    })

    btn.addEventListener('click', async () => {
      if (isDisabled) return
      currentRating = i
      hoveredRating = 0
      renderStars()

      if (onChange) {
        await onChange(currentRating)
      }
    })

    starButtons.push(btn)
    fragment.appendChild(btn)
  }

  starsContainer.appendChild(fragment)

  starsContainer.addEventListener('mouseleave', () => {
    hoveredRating = 0
    renderStars()
  })

  renderStars()

  return {
    element: root,
    setRating(rating: number) {
      currentRating = Math.max(0, Math.min(maxStars, rating))
      renderStars()
    },
    getRating() {
      return currentRating
    },
    setDisabled(nextDisabled: boolean) {
      isDisabled = nextDisabled
      renderStars()
    }
  }
}
