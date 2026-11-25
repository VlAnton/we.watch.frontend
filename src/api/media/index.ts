import { apiFetch } from '../client'
import { MediaItem, TMDBSearchResponse } from '../types'

export function getMedia(
  query: string,
  page: number,
  options?: { signal?: AbortSignal }
) {
  const params = new URLSearchParams()
  const trimmed = query.trim()

  if (trimmed.length) {
    params.set('query', trimmed)
    params.set('page', page.toString())
  }

  const endpoint = `/api/media/search${params.toString() ? `?${params.toString()}` : ''}`

  return apiFetch<TMDBSearchResponse<MediaItem>>(endpoint, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    },
    signal: options?.signal
  })
}
