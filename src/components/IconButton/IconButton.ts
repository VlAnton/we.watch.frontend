import './IconButton.scss'

import loaderSvg from '@/assets/icons/loader.svg?raw'
import { setIcon } from '@/utils/setIcon'

import buttonTemplate from './IconButton.html?raw'

export type IconButtonType =
  'primary' | 'secondary' | 'secondary-altered' | 'transparent' | 'outlined'

interface IconButtonProps<TData = void> {
  icon: string | SVGElement | HTMLElement
  unclickable?: boolean
  size?: 's' | 'm' | 'l'
  type?: IconButtonType
  isLoading?: boolean
  onClick?: (event?: MouseEvent) => void | Promise<TData>
}

export interface IconButton {
  element: HTMLButtonElement
  setIcon: (icon: string | SVGElement | HTMLElement) => void
  setType: (type: IconButtonType) => void
  setLoading: (loading: boolean) => void
}

const iconButtonTemplateEl = document.createElement('template')
iconButtonTemplateEl.innerHTML = buttonTemplate

export function createIconButton<TData = void>(
  props: IconButtonProps<TData>
): IconButton {
  const buttonRoot = iconButtonTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLButtonElement

  const iconContainer = buttonRoot.querySelector<HTMLElement>(
    '.icon-button__icon-container'
  )!

  const buttonSize = props.size ?? 'm'
  let currentType: IconButtonType = props.type ?? 'primary'
  let currentIcon: string | SVGElement | HTMLElement = props.icon
  let isLoadingState = false

  buttonRoot.classList.add(`icon-button--${buttonSize}`, `icon-button--${currentType}`)

  if (props.unclickable) {
    buttonRoot.classList.add('icon-button--unclickable')
  }

  function setType(type: IconButtonType) {
    buttonRoot.classList.remove(`icon-button--${currentType}`)
    currentType = type
    buttonRoot.classList.add(`icon-button--${currentType}`)
  }

  function renderIcon() {
    iconContainer.innerHTML = ''
    setIcon(isLoadingState ? loaderSvg : currentIcon, iconContainer)
  }

  function setLoading(loading: boolean) {
    isLoadingState = loading
    buttonRoot.classList.toggle('icon-button--loading', loading)
    buttonRoot.disabled = loading
    renderIcon()
  }

  setLoading(Boolean(props.isLoading))

  if (props.onClick) {
    buttonRoot.addEventListener('click', (event) => {
      if (isLoadingState) return
      props.onClick!(event)
    })
  }

  return {
    element: buttonRoot,
    setIcon(icon) {
      currentIcon = icon
      if (!isLoadingState) {
        renderIcon()
      }
    },
    setType,
    setLoading
  }
}
