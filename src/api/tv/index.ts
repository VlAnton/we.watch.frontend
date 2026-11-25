import { apiFetch } from '../client'
import { MediaItem, TMDBMediaDetails, TMDBSearchResponse } from '../types'

export function getTvShows(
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

  const endpoint = `/api/tv/search${params.toString() ? `?${params.toString()}` : ''}`

  return apiFetch<TMDBSearchResponse<MediaItem>>(endpoint, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    },
    signal: options?.signal
  })
}

export function getTMDBTvShowDetails(tvId: number) {
  return apiFetch<TMDBMediaDetails>(`/api/tv/${tvId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  })
}
