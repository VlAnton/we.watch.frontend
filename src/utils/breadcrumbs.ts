export function setCurrentBreadcrumb(container: HTMLElement, text: string) {
  container.querySelector('.link__breadcrumb--disabled')?.remove()

  const currentEl = document.createElement('span')
  currentEl.classList.add(
    'link',
    'link__sm',
    'link__breadcrumb',
    'link__breadcrumb--disabled'
  )
  currentEl.textContent = text
  container.appendChild(currentEl)
}
