import { apiFetch } from '../client'
import { MediaItem } from '../types'
import {
  MediaRatingsResponse,
  RateMediaPayload,
  RateMediaResponse,
  Room,
  RoomAddMediaItem,
  RoomDetailsResponse,
  RoomMemberRating,
  RoomPayload,
  RoomsDeleteResponse,
  RoomsGetResponse,
  RoomsPostResponse,
  RoomWithMovies,
  WatchStatus
} from './types'

export function createRoom(payload: RoomPayload) {
  return apiFetch<RoomsPostResponse>('/api/rooms/', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

export function joinRoom(payload: { code: string }) {
  return apiFetch<{ success: boolean; room: Room }>('/api/rooms/join', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

export async function leaveRoom(roomId: number) {
  return apiFetch<{ success: boolean; message: string }>(`/api/rooms/${roomId}/leave`, {
    method: 'POST'
  })
}

export function deleteRoom(roomId: number) {
  return apiFetch<RoomsDeleteResponse>(`/api/rooms/${roomId}`, {
    method: 'DELETE'
  })
}

export function getRoomsList(query?: string, options?: { signal?: AbortSignal }) {
  const params = new URLSearchParams()
  const trimmed = query?.trim() ?? ''

  if (trimmed.length) {
    params.set('query', trimmed)
  }

  const endpoint = `/api/rooms/my${params.toString() ? `?${params.toString()}` : ''}`

  return apiFetch<RoomsGetResponse>(endpoint, {
    signal: options?.signal
  })
}

export function getJoinedRoomsList(query?: string, options?: { signal?: AbortSignal }) {
  const params = new URLSearchParams()
  const trimmed = query?.trim() ?? ''

  if (trimmed.length) {
    params.set('query', trimmed)
  }

  const endpoint = `/api/rooms/joined${params.toString() ? `?${params.toString()}` : ''}`

  return apiFetch<RoomsGetResponse>(endpoint, {
    signal: options?.signal
  })
}

export async function getUserRoomsWithMovies() {
  const res = await apiFetch<{ rooms: RoomWithMovies[] } | RoomWithMovies[]>(
    '/api/rooms/my/with-movies'
  )
  return Array.isArray(res) ? res : (res.rooms ?? [])
}

export function getRoomDetails(roomId: number, query: string = '') {
  const params = new URLSearchParams()
  const trimmed = query.trim()

  if (trimmed.length) {
    params.set('query', trimmed)
  }
  const endpoint = `/api/rooms/${roomId}/watchlist${params.toString() ? `?${params.toString()}` : ''}`
  return apiFetch<RoomDetailsResponse>(endpoint)
}

export function addToWatchlist(payload: MediaItem, roomId?: number) {
  return apiFetch<RoomAddMediaItem>(`/api/rooms/${roomId}/watchlist`, {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

export function removeFromWatchlist(roomId: number, movieId: number) {
  return apiFetch<RoomsDeleteResponse>(`/api/rooms/${roomId}/watchlist/${movieId}`, {
    method: 'DELETE'
  })
}

export function rateMediaInRoom(roomId: number, payload: RateMediaPayload) {
  return apiFetch<MediaRatingsResponse>(`/api/rooms/${roomId}/ratings`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function getRoomMediaRatings(
  roomId: number,
  movieId: number,
  mediaType: 'movie' | 'tv' = 'movie'
) {
  const params = new URLSearchParams({ mediaType })
  return apiFetch<MediaRatingsResponse>(
    `/api/rooms/${roomId}/ratings/${movieId}?${params.toString()}`
  )
}

export function getAllRoomRatings(roomId: number) {
  return apiFetch<{
    ratings: Array<RoomMemberRating & { movieId: number; mediaType: 'movie' | 'tv' }>
  }>(`/api/rooms/${roomId}/ratings`)
}

export function deleteMediaRatingInRoom(
  roomId: number,
  movieId: number,
  mediaType: 'movie' | 'tv' = 'movie'
) {
  const params = new URLSearchParams({ mediaType })
  return apiFetch<MediaRatingsResponse>(
    `/api/rooms/${roomId}/ratings/${movieId}?${params.toString()}`,
    { method: 'DELETE' }
  )
}

export function getRoomRecommendations(roomId: number) {
  return apiFetch<{ results: MediaItem[] }>(`/api/rooms/${roomId}/recommendations`)
}

export function updateMovieWatchStatus(
  roomId: number,
  movieId: number,
  status: WatchStatus,
  mediaType: 'movie' | 'tv' = 'movie'
) {
  return apiFetch<RateMediaResponse>(`/api/rooms/${roomId}/watchlist/${movieId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({
      status,
      mediaType: mediaType === 'tv' ? 'tv' : 'movie'
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  })
}
