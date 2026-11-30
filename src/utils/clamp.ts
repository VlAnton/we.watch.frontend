const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d')!

export function applySmartTitleClamp(element: HTMLElement, text: string): () => void {
  element.textContent = text
  element.title = text

  const words = text.split(/\s+/).filter(Boolean)

  const checkOverflow = () => {
    const containerWidth = element.clientWidth
    if (!containerWidth || words.length === 0) return

    const style = getComputedStyle(element)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`

    const maxWordWidth = Math.max(...words.map((w) => ctx.measureText(w).width))

    if (maxWordWidth > containerWidth) {
      element.style.display = 'block'
      element.style.whiteSpace = 'nowrap'
      element.style.textOverflow = 'ellipsis'
    } else {
      element.style.display = ''
      element.style.whiteSpace = ''
      element.style.textOverflow = ''
    }
  }

  const observer = new ResizeObserver(checkOverflow)
  observer.observe(element)
  checkOverflow()

  return () => observer.disconnect()
}
