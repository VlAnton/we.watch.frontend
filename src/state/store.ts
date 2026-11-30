import type { User } from '@/api/auth'
import type { Room, RoomWithMovies } from '@/api/rooms/types'

import { effect, reactive } from './reactivity'

const USER_STORAGE_KEY = 'wewatch_user'
const mobileQuery = window.matchMedia('(max-width: 768px)')

function loadUserFromStorage(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export interface AppState {
  user: User | null
  roomsWithMovies: RoomWithMovies[]
  rooms: Room[]
  isMobile: boolean
}

export const store = reactive<AppState>({
  user: loadUserFromStorage(),
  roomsWithMovies: [],
  rooms: [],
  isMobile: mobileQuery.matches
})

effect(() => {
  if (store.user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(store.user))
  } else {
    localStorage.removeItem(USER_STORAGE_KEY)
  }
})

mobileQuery.addEventListener('change', (e) => {
  store.isMobile = e.matches
})
