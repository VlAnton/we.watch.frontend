import { parseSvg } from './svg'

export function setIcon(
  icon: string | SVGElement | HTMLElement,
  iconContainer: HTMLElement
) {
  if (typeof icon === 'string') {
    const svgNode = parseSvg(icon)
    iconContainer.appendChild(svgNode)
  } else {
    iconContainer.appendChild(icon)
  }
}
