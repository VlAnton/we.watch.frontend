import { MediaItem } from '../types'

export interface RoomPayload {
  name: string
}

export interface RoomsPostResponse {
  success: boolean
  room: Room
}

export interface RoomsDeleteResponse {
  success: boolean
  item: MediaItem
}

export interface RoomsGetResponse {
  rooms: Room[]
}

export interface RoomDetailsResponse {
  room: Room
  watchlist: RoomWatchlistItem[]
}

export interface Room {
  id: number
  name: string
  code: string
  createdBy: number
  createdAt: string
  moviesCount: number
  membersCount: number
}

export interface RoomWatchlistItem extends MediaItem {
  id: number
  movieId: number
  title: string
  posterPath: string
  status: WatchStatus
  addedBy: number
  addedByUsername: string
  createdAt: string
}

export interface RoomWithMovies extends Room {
  watchlist: RoomWatchlistItem[]
}

export interface RoomAddMediaItem {
  success: boolean
  item: MediaItem
}

export interface RoomMemberRating {
  userId: number
  username: string
  rating: number
  updatedAt?: string
}

export interface MediaRatingsResponse {
  average: number | null
  ratings: RoomMemberRating[]
}

export interface RateMediaPayload {
  movieId: number
  mediaType?: 'movie' | 'tv'
  rating: number
}

export interface RateMediaResponse {
  success: boolean
  item: {
    id: number
    roomId: number
    movieId: number
    mediaType: 'movie' | 'tv'
    title: string
    status: WatchStatus
  }
}

export type WatchStatus = 'to_watch' | 'watched'
