import type { User } from '@/api/auth'
import type { Room, RoomWithMovies } from '@/api/rooms/types'

import { reactive } from './reactivity'

export interface AppState {
  user: User | null
  roomsWithMovies: RoomWithMovies[]
  rooms: Room[]
  isMobile: boolean
}

const mobileQuery = window.matchMedia('(max-width: 768px)')

export const store = reactive<AppState>({
  user: null,
  roomsWithMovies: [],
  rooms: [],
  isMobile: mobileQuery.matches
})

mobileQuery.addEventListener('change', (e) => {
  store.isMobile = e.matches
})
