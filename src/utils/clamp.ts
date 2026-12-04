const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d')!

export function applySmartTitleClamp(element: HTMLElement, text: string): () => void {
  element.textContent = text
  element.title = text

  const wordSegments = text.split(/[\s-]+/).filter(Boolean)
  let rafId: number | null = null
  let lastWidth = -1

  const checkOverflow = () => {
    const containerWidth = element.clientWidth
    if (!containerWidth || wordSegments.length === 0) return

    const style = getComputedStyle(element)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`

    const maxSegmentWidth = Math.max(
      ...wordSegments.map((segment) => ctx.measureText(segment).width)
    )

    if (maxSegmentWidth > containerWidth) {
      element.style.overflowWrap = 'anywhere'
      element.style.wordBreak = 'break-word'
    } else {
      element.style.overflowWrap = ''
      element.style.wordBreak = ''
    }
  }

  const observer = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) return

    const newWidth = Math.round(entry.contentRect.width)
    if (newWidth === lastWidth) return
    lastWidth = newWidth

    if (rafId !== null) {
      cancelAnimationFrame(rafId)
    }

    rafId = requestAnimationFrame(() => {
      rafId = null
      checkOverflow()
    })
  })

  observer.observe(element)
  checkOverflow()

  return () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
    }
    observer.disconnect()
  }
}
