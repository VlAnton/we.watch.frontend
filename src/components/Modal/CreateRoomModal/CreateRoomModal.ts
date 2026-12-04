import './CreateRoomModal.scss'

import { createRoom, getUserRoomsWithMovies } from '@/api/rooms'
import { createButton } from '@/components/Button/Button'
import { createInputField } from '@/components/Input/Input'
import { toast } from '@/components/Toast/Toast'
import { router } from '@/main'
import { store } from '@/state/store'

import { createBaseModal } from '../BaseModal/BaseModal'
import createRoomModalTemplate from './CreateRoomModal.html?raw'

interface CreateRoomModalProps {
  redirect?: boolean
}

const createRoomModalTemplateEl = document.createElement('template')
createRoomModalTemplateEl.innerHTML = createRoomModalTemplate

export function createRoomModal(props: CreateRoomModalProps) {
  const root = createRoomModalTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  const modalInputs = root.querySelector('.modal-form__inputs')! as HTMLElement

  const nameInputEl = createInputField({
    required: true,
    label: 'Название комнаты',
    id: 'room-name',
    name: 'room-name',
    placeholder: 'Введите название комнаты'
  })

  const submitBtnEl = createButton({
    size: store.isMobile ? 's' : 'l',
    text: 'Создать'
  })

  root.appendChild(submitBtnEl.element)
  modalInputs.appendChild(nameInputEl.element)

  const modalEl = createBaseModal({
    title: 'создать комнату',
    content: root
  })

  root.addEventListener('submit', async (event: Event) => {
    event.preventDefault()

    const name = nameInputEl.getValue()
    try {
      const { room } = await createRoom({ name })
      modalEl.close()
      toast.success('Успех', {
        title: `Комната ${room.name} успешно создана`
      })
      if (!props.redirect) {
        store.roomsWithMovies = await getUserRoomsWithMovies()
        return
      }
      const url = `/rooms/${room.id}`
      router.navigate(url)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      const message = err instanceof Error ? err.message : 'Произошла ошибка'
      toast.error(message, {
        title: 'Произошла ошибка при создании комнаты'
      })
    }
  })

  return modalEl
}
