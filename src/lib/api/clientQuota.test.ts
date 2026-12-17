import { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from '../auth/tokenStore'
import {
  AI_QUOTA_EXCEEDED_EVENT,
  getApiErrorMessage,
  http,
  setUnauthorizedHandler,
} from './client'
import { generateStudentLearningPath } from './studentLearningApi'

describe('AI quota 429 handling', () => {
  const originalAdapter = http.defaults.adapter
  const onUnauthorized = vi.fn()

  beforeEach(() => {
    onUnauthorized.mockReset()
    setUnauthorizedHandler(onUnauthorized)
    tokenStore.set('valid-token')
  })

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    setUnauthorizedHandler(() => {})
    tokenStore.clear()
    vi.restoreAllMocks()
  })

  it('emits the quota event without refreshing, retrying, or logging out', async () => {
    const requests: string[] = []
    const listener = vi.fn()
    window.addEventListener(AI_QUOTA_EXCEEDED_EVENT, listener)

    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      requests.push(config.url ?? '')
      throw new AxiosError('quota reached', 'ERR_BAD_REQUEST', config, undefined, {
        status: 429,
        statusText: 'Too Many Requests',
        headers: {},
        config,
        data: { message: 'AI daily quota reached.', code: 'AI_QUOTA_EXCEEDED' },
      })
    })
    http.defaults.adapter = adapter

    let caught: unknown
    try {
      await generateStudentLearningPath({ maxItems: 8 })
    } catch (error) {
      caught = error
    }

    expect(caught).toBeTruthy()
    expect(requests).toEqual(['/api/student/learning-path/generate'])
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(tokenStore.get()).toBe('valid-token')
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getApiErrorMessage(caught, 'fallback')).toContain('hết lượt sử dụng AI')

    window.removeEventListener(AI_QUOTA_EXCEEDED_EVENT, listener)
  })

  it('also recognizes the legacy message-only quota response', async () => {
    const listener = vi.fn()
    window.addEventListener(AI_QUOTA_EXCEEDED_EVENT, listener)

    http.defaults.adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('quota reached', 'ERR_BAD_REQUEST', config, undefined, {
        status: 429,
        statusText: 'Too Many Requests',
        headers: {},
        config,
        data: { message: 'AI daily quota reached.' },
      })
    })

    let caught: unknown
    try {
      await generateStudentLearningPath({ maxItems: 8 })
    } catch (error) {
      caught = error
    }

    expect(listener).toHaveBeenCalledTimes(1)
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(tokenStore.get()).toBe('valid-token')
    expect(getApiErrorMessage(caught, 'fallback')).toContain('hết lượt sử dụng AI')

    window.removeEventListener(AI_QUOTA_EXCEEDED_EVENT, listener)
  })
})
