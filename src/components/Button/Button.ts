import loaderSvg from '@/assets/icons/loader.svg?raw'
import { setIcon } from '@/utils/setIcon'

import buttonTemplate from './Button.html?raw'

interface ButtonProps<TData = void> {
  text: string
  size?: 's' | 'm' | 'l'
  type?: 'primary' | 'secondary' | 'secondary-altered' | 'transparent' | 'outlined'
  icon?: string | SVGElement | HTMLElement
  width?: string
  isLoading?: boolean
  onClick?: (event?: MouseEvent) => void | Promise<TData>
}

export interface Button {
  element: HTMLButtonElement
  setText: (text: string) => void
  setIcon: (icon?: string | SVGElement | HTMLElement) => void
  setLoading: (loading: boolean) => void
}

const buttonTemplateEl = document.createElement('template')
buttonTemplateEl.innerHTML = buttonTemplate

export function createButton<TData = void>(props: ButtonProps<TData>): Button {
  const buttonRoot = buttonTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLButtonElement
  const buttonText = buttonRoot.querySelector<HTMLElement>('.button__text')!
  const buttonIcon = buttonRoot.querySelector<HTMLElement>('.button__icon-container')!

  const buttonSize = props.size ?? 'm'
  buttonRoot.classList.add(`button--${buttonSize}`)
  buttonRoot.classList.add(`button--${props.type ?? 'primary'}`)

  if (props.width) {
    buttonRoot.style.width = props.width
  }

  buttonText.textContent = props.text

  // Храним текущую обычную иконку, чтобы вернуть её после окончания загрузки
  let currentIcon = props.icon
  let isLoadingState = false

  const renderIcon = () => {
    buttonIcon.innerHTML = ''

    if (isLoadingState) {
      setIcon(loaderSvg, buttonIcon)
      buttonIcon.style.display = 'inline-flex'
    } else if (currentIcon) {
      setIcon(currentIcon, buttonIcon)
      buttonIcon.style.display = 'inline-flex'
    } else {
      buttonIcon.style.display = 'none'
    }
  }

  const setLoading = (loading: boolean) => {
    isLoadingState = loading
    buttonRoot.classList.toggle('button--loading', loading)
    buttonRoot.disabled = loading
    renderIcon()
  }

  // Начальная отрисовка
  setLoading(Boolean(props.isLoading))

  if (props.onClick) {
    buttonRoot.addEventListener('click', async (event) => {
      if (isLoadingState) return

      const result = props.onClick!(event)

      // Если onClick вернул Promise — автоматически крутим лоадер до завершения
      if (result && typeof (result as Promise<TData>).then === 'function') {
        setLoading(true)
        try {
          await result
        } finally {
          setLoading(false)
        }
      }
    })
  }

  return {
    element: buttonRoot,
    setText(text: string) {
      buttonText.textContent = text
    },
    setIcon(icon) {
      currentIcon = icon
      if (!isLoadingState) {
        renderIcon()
      }
    },
    setLoading
  }
}
