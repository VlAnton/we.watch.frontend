import './RatingPicker.scss'

import starSvg from '@/assets/icons/star.svg?raw'
import { parseSvg } from '@/utils/svg'

import templateHtml from './RatingPicker.html?raw'

export interface RatingPickerProps {
  initialRating?: number // Текущая оценка (0 — не оценено)
  maxStars?: number // По умолчанию 10
  disabled?: boolean
  onChange?: (rating: number) => void | Promise<void> // 0 означает удаление оценки
}

export interface RatingPickerInstance {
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
}: RatingPickerProps = {}): RatingPickerInstance {
  const root = templateEl.content.firstElementChild!.cloneNode(true) as HTMLElement
  const starsContainer = root.querySelector<HTMLElement>('.star-rating__stars')!

  let currentRating = Math.max(0, Math.min(maxStars, initialRating))
  let hoveredRating = 0
  let isDisabled = disabled

  const starButtons: HTMLButtonElement[] = []

  function renderStars() {
    const isHovering = !isDisabled && hoveredRating > 0

    starButtons.forEach((btn, index) => {
      const starValue = index + 1
      btn.disabled = isDisabled

      let isFilled = false
      let isHovered = false
      let isDimmed = false

      if (isHovering) {
        if (starValue <= hoveredRating) {
          if (starValue <= currentRating) {
            isFilled = true
          } else {
            isHovered = true
          }
        } else if (starValue <= currentRating) {
          isDimmed = true
        }
      } else {
        isFilled = starValue <= currentRating
      }

      btn.classList.toggle('rating-picker__star--filled', isFilled)
      btn.classList.toggle('rating-picker__star--hovered', isHovered)
      btn.classList.toggle('rating-picker__star--dimmed', isDimmed)
      btn.setAttribute('aria-checked', String(starValue === currentRating))
    })
  }

  const fragment = document.createDocumentFragment()

  for (let i = 1; i <= maxStars; i++) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'rating-picker__star'
    btn.setAttribute('role', 'radio')
    btn.setAttribute('aria-label', `Оценка ${i} из ${maxStars}`)
    btn.dataset.value = String(i)

    btn.appendChild(parseSvg(starSvg))

    btn.addEventListener('mouseenter', () => {
      if (isDisabled) return
      hoveredRating = i
      renderStars()
    })

    btn.addEventListener('click', async () => {
      if (isDisabled) return

      const nextRating = i === currentRating ? 0 : i
      currentRating = nextRating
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
