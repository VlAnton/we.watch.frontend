import { getMe } from '@/api/auth'
import { HttpError } from '@/api/error'
import {
  createMainLayout,
  type MainLayoutInstance
} from '@/layouts/MainLayout/MainLayout'
import {
  createMobileLayout,
  type MobileLayoutInstance
} from '@/layouts/MobileLayout/MobileLayout'
import { renderErrorPage } from '@/pages/Error/Error'
import { reactive } from '@/state/reactivity'
import { store } from '@/state/store'

import type { CleanupFn, LayoutType, Route, RouteParams } from './types'

const ROOM_ROUTE_REGEXP = '^/rooms/\\d+$'

const BREADCRUMBS_TITLES_MAP = {
  '^/rooms$': 'мои комнаты',
  [ROOM_ROUTE_REGEXP]: 'комната',
  '^/rooms/\\d+/movies$': 'каталог фильмов',
  '^/movies$': 'каталог фильмов'
}

export class Router {
  private routes: Route[] = []
  private rootElement: HTMLElement | Promise<HTMLElement>
  private currentCleanup: CleanupFn | null = null
  private activeParams: Record<string, string> = {}
  private previousPath: string | null = null
  private navigationId = 0

  private mainLayout: MainLayoutInstance
  private mobileLayout: MobileLayoutInstance

  private currentPageElement: HTMLElement | null = null
  private currentTargetLayout: LayoutType = 'main'

  private state = reactive({
    currentPath: null as string | null,
    search: ''
  })

  constructor(rootElement: HTMLElement | Promise<HTMLElement>, onLogout: () => void) {
    this.rootElement = rootElement

    const layoutProps = {
      onLogout,
      onNavigateHome: () => this.navigate('/'),
      getCurrentRoute: () => this.currentRoute
    }

    this.mainLayout = createMainLayout(layoutProps)
    this.mobileLayout = createMobileLayout(layoutProps)

    window.addEventListener('popstate', () => {
      this.handleRoute(window.location.pathname + window.location.search)
    })

    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('a')
      if (
        target &&
        target.href &&
        target.origin === window.location.origin &&
        !target.hasAttribute('target') &&
        !target.hasAttribute('download')
      ) {
        e.preventDefault()
        this.navigate(target.pathname + target.search)
      }
    })
  }

  public get params(): Record<string, string> {
    return this.activeParams
  }

  public get query(): URLSearchParams {
    return new URLSearchParams(this.state.search)
  }

  public get currentRoute(): string | null {
    return this.state.currentPath
  }

  public get previousRoute(): string | null {
    return this.previousPath
  }

  public setBreadcrumbs(container: HTMLElement, roomName?: string) {
    container.innerHTML = ''
    const cleanPath = this.state.currentPath?.split('?')[0]
    const paths = cleanPath?.split('/')
    if (!paths) return

    for (let i = paths.length - 1; i >= 2; i--) {
      const breadcrumbPath = `/${paths.slice(1, i).join('/')}`

      const breadcrumbEl = document.createElement('a')
      breadcrumbEl.classList.add('link', 'link__sm', 'link__breadcrumb')
      breadcrumbEl.href = breadcrumbPath

      for (const [key, value] of Object.entries(BREADCRUMBS_TITLES_MAP)) {
        const breadcrumbRegExp = new RegExp(key)
        const isMatched = breadcrumbRegExp.test(breadcrumbPath)
        if (isMatched && key === ROOM_ROUTE_REGEXP && roomName) {
          breadcrumbEl.textContent = `${value} «${roomName.toLowerCase()}»`
        } else if (isMatched) {
          breadcrumbEl.textContent = value
        }
      }

      container.prepend(breadcrumbEl)
    }
  }

  public addRoute(route: Route): this {
    this.routes.push(route)
    return this
  }

  public navigate(url: string): void {
    window.history.pushState({}, '', url)
    this.handleRoute(window.location.pathname + window.location.search)
  }

  public back(fallbackUrl: string = '/'): void {
    if (this.previousPath) {
      this.navigate(this.previousPath)
    } else {
      this.navigate(fallbackUrl)
    }
  }

  public start(): void {
    this.handleRoute(window.location.pathname + window.location.search)
  }

  private async syncLayout(): Promise<void> {
    if (!this.currentPageElement) return

    const root = await this.rootElement

    if (this.currentTargetLayout === 'none') {
      if (root.firstElementChild !== this.currentPageElement) {
        root.innerHTML = ''
        root.appendChild(this.currentPageElement)
      }
      return
    }

    const activeLayout = store.isMobile ? this.mobileLayout : this.mainLayout

    if (root.firstElementChild !== activeLayout.element) {
      root.innerHTML = ''
      root.appendChild(activeLayout.element)
    }

    activeLayout.setContent(this.currentPageElement)
  }

  private matchRoute(pattern: string, path: string): RouteParams | null {
    if (pattern === '/' && path === '/') return {}

    const patternSegments = pattern.split('/').filter(Boolean)
    const pathSegments = path.split('/').filter(Boolean)

    if (patternSegments.length !== pathSegments.length) return null

    const params: RouteParams = {}
    for (let i = 0; i < patternSegments.length; i++) {
      if (patternSegments[i].startsWith(':')) {
        params[patternSegments[i].slice(1)] = decodeURIComponent(pathSegments[i])
      } else if (patternSegments[i] !== pathSegments[i]) {
        return null
      }
    }
    return params
  }

  private async handleRoute(fullUrl: string): Promise<void> {
    const currentNavId = ++this.navigationId
    const [pathname, search = ''] = fullUrl.split('?')
    const cleanPath = pathname || '/'

    let matchedRoute: Route | null = null
    let params: RouteParams = {}

    for (const route of this.routes) {
      const matched = this.matchRoute(route.path, cleanPath)
      if (matched !== null) {
        matchedRoute = route
        params = matched
        break
      }
    }

    const root = await this.rootElement
    if (currentNavId !== this.navigationId) return

    if (!matchedRoute) {
      this.activeParams = {}
      this.currentPageElement = null
      this.state.search = search
      this.state.currentPath = fullUrl
      renderErrorPage(root as HTMLDivElement, new HttpError(404, 'Страница не найдена'))
      return
    }

    if (matchedRoute.isProtected) {
      try {
        await getMe()
      } catch {
        if (currentNavId === this.navigationId) {
          window.dispatchEvent(new CustomEvent('auth:unauthorized'))
        }
        return
      }
    }

    if (currentNavId !== this.navigationId) return

    if (this.state.currentPath && this.state.currentPath !== fullUrl) {
      this.previousPath = this.state.currentPath
    }

    this.activeParams = params
    this.state.search = search
    this.state.currentPath = fullUrl

    if (this.currentCleanup) {
      this.currentCleanup()
      this.currentCleanup = null
    }

    if (matchedRoute.title) {
      document.title = `${matchedRoute.title} | We.Watch`
    }

    const searchParams = new URLSearchParams(search)
    const result = await matchedRoute.render({ params, query: searchParams })

    if (currentNavId !== this.navigationId) return

    const pageElement = result instanceof HTMLElement ? result : result.element

    if (!pageElement) {
      console.warn('Страница ничего не вернула в render()!', matchedRoute.path)
      return
    }

    if (!(result instanceof HTMLElement) && result.cleanup) {
      this.currentCleanup = result.cleanup
    }

    this.currentPageElement = pageElement
    this.currentTargetLayout = matchedRoute.layout ?? 'main'
    await this.syncLayout()
  }
}
