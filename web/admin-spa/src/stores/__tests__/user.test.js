import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { setLocale } from '@/i18n'
import { useUserStore } from '../user.js'

// The login request fails with this status and body, without network
function failLogin(status, data) {
  vi.spyOn(axios, 'post').mockRejectedValueOnce(
    Object.assign(new Error(`Request failed with status code ${status}`), {
      response: { status, data }
    })
  )
}

describe('user store login', () => {
  beforeAll(async () => {
    await setLocale('de', { persist: false })
  })
  afterAll(async () => {
    await setLocale('en', { persist: false })
  })
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('translates the error code of a failed login', async () => {
    failLogin(401, { error: 'Invalid credentials', message: 'x', code: 'INVALID_CREDENTIALS' })
    await expect(useUserStore().login({ username: 'a', password: 'b' })).rejects.toThrow(
      'Benutzername oder Passwort ist falsch'
    )
  })

  it('keeps the raw server message when there is no code', async () => {
    failLogin(403, { message: 'Your account has been disabled.' })
    await expect(useUserStore().login({ username: 'a', password: 'b' })).rejects.toThrow(
      'Your account has been disabled.'
    )
  })

  it('translates the code of a success: false answer', async () => {
    vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: { success: false, message: 'x', code: 'INVALID_CREDENTIALS' }
    })
    await expect(useUserStore().login({ username: 'a', password: 'b' })).rejects.toThrow(
      'Benutzername oder Passwort ist falsch'
    )
  })
})
