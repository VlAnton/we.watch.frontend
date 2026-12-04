import './AuthModal.scss'

import { loginUser, registerUser, User } from '@/api/auth'
import { createButton } from '@/components/Button/Button'
import { createInputField, InputFieldInstance } from '@/components/Input/Input'
import { createTab } from '@/components/Tab/Tab'
import { store } from '@/state/store'

import { createBaseModal } from '../BaseModal/BaseModal'
import templateHtml from './AuthModal.html?raw'

interface AuthPageProps {
  onSuccess: (user: User) => void
  onError: (message: string) => void
}

type AuthMode = 'login' | 'register'

const authModalTemplateEl = document.createElement('template')
authModalTemplateEl.innerHTML = templateHtml

function toggleUsernameField(
  usernameWrapper: HTMLElement,
  usernameField: InputFieldInstance,
  show: boolean
) {
  if (show) {
    usernameWrapper.classList.remove('auth-modal__input-collapsible--collapsed')
    usernameField.input.required = true
  } else {
    usernameWrapper.classList.add('auth-modal__input-collapsible--collapsed')
    usernameField.input.required = false
    usernameField.clearError()
  }
}

function createUsernameField(): InputFieldInstance {
  const usernameField = createInputField({
    id: 'username',
    name: 'username',
    type: 'text',
    label: 'Имя пользователя',
    placeholder: 'ivan_ivanov',
    required: true
  })

  const usernameWrapper = document.createElement('div')
  usernameWrapper.className = 'auth-modal__input-collapsible'

  const usernameInner = document.createElement('div')
  usernameInner.className = 'auth-modal__input-collapsible-inner'
  usernameInner.appendChild(usernameField.element)
  usernameWrapper.appendChild(usernameInner)
  usernameField.element = usernameWrapper

  return usernameField
}

function setInputFields() {
  const usernameField = createUsernameField()

  const emailField = createInputField({
    id: 'email',
    name: 'email',
    type: 'email',
    label: 'Email',
    placeholder: 'example@mail.com',
    required: true
  })

  const passwordField = createInputField({
    id: 'password',
    name: 'password',
    type: 'password',
    label: 'Пароль',
    placeholder: 'Минимум 6 символов',
    required: true
  })

  return {
    usernameField,
    emailField,
    passwordField
  }
}

export function createAuthModal(props: AuthPageProps) {
  const modalRoot = authModalTemplateEl.content.firstElementChild!.cloneNode(
    true
  ) as HTMLElement

  if (!modalRoot) {
    throw new Error('Не удалось загрузить шаблон AuthPage')
  }

  const form = modalRoot.querySelector('.auth-modal__form') as HTMLFormElement
  const tabsEl = modalRoot.querySelector('.auth-modal__tabs') as HTMLFormElement
  const fieldsContainer = form.querySelector('.auth-modal__inputs') as HTMLElement

  const tabLoginEl = createTab({
    text: 'войти',
    type: 'button',
    size: store.isMobile ? 's' : 'm'
  })
  const tabRegisterEl = createTab({
    text: 'зарегистрироваться',
    type: 'button',
    size: store.isMobile ? 's' : 'm'
  })
  tabsEl.appendChild(tabLoginEl.element)
  tabsEl.appendChild(tabRegisterEl.element)

  let currentMode: AuthMode = 'login'

  const submitBtn = createButton({
    size: store.isMobile ? 's' : 'l',
    text: 'войти',
    type: 'primary',
    width: '100%'
  })
  form.appendChild(submitBtn)

  const { usernameField, emailField, passwordField } = setInputFields()
  toggleUsernameField(usernameField.element, usernameField, false)
  fieldsContainer.appendChild(usernameField.element)
  fieldsContainer.appendChild(emailField.element)
  fieldsContainer.appendChild(passwordField.element)

  function switchMode(mode: AuthMode) {
    currentMode = mode
    usernameField.clearError()
    emailField.clearError()
    passwordField.clearError()

    if (mode === 'login') {
      tabLoginEl.toggleActive(true)
      tabRegisterEl.toggleActive(false)

      submitBtn.textContent = 'войти'

      toggleUsernameField(usernameField.element, usernameField, false)
    } else {
      tabLoginEl.toggleActive(false)
      tabRegisterEl.toggleActive(true)

      submitBtn.textContent = 'зарегистрироваться'
      toggleUsernameField(usernameField.element, usernameField, true)
    }
  }

  tabLoginEl.element.addEventListener('click', () => switchMode('login'))
  tabRegisterEl.element.addEventListener('click', () => switchMode('register'))

  form.addEventListener('submit', async (event) => {
    event.preventDefault()

    usernameField.clearError()
    emailField.clearError()
    passwordField.clearError()

    const usernameVal = usernameField.getValue()
    const emailVal = emailField.getValue()
    const passwordVal = passwordField.getValue()

    if (!emailVal) {
      emailField.setError('Заполните это поле')
    }

    if (!emailVal.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      emailField.setError('Email должен быть в формате user@domain.com')
    }

    if (!passwordVal) {
      passwordField.setError('Введите пароль')
    } else if (passwordVal.length < 6) {
      passwordField.setError('Минимум 6 символов')
    }

    if (currentMode === 'register' && usernameVal.length < 3) {
      usernameField.setError('Имя должно быть от 3 символов')
    }

    if (usernameField.hasErrors || emailField.hasErrors || passwordField.hasErrors) {
      return
    }

    submitBtn.disabled = true
    submitBtn.textContent = 'Загрузка...'

    try {
      let result
      if (currentMode === 'login') {
        result = await loginUser({ email: emailVal, password: passwordVal })
        store.user = result.user
      } else {
        result = await registerUser({
          username: usernameVal,
          email: emailVal,
          password: passwordVal
        })
      }

      props.onSuccess(result.user)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      const message = err instanceof Error ? err.message : 'Произошла ошибка'
      props.onError(message)
    } finally {
      submitBtn.disabled = false
      submitBtn.textContent = currentMode === 'login' ? 'Войти' : 'Создать аккаунт'
    }
  })

  const baseModalEl = createBaseModal({
    content: modalRoot,
    closable: false,
    title: 'we.watch'
  })

  tabLoginEl.toggleActive(true)

  return baseModalEl
}
