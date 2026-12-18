import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchDecomposition } from './math'

describe('API base URL configuration', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  it('keeps relative API paths when VITE_API_BASE_URL is unset', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')

    await fetchDecomposition(8, 5)

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/math/decompose',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('prefixes API requests with the configured origin', async () => {
    vi.stubEnv('VITE_API_BASE_URL', ' https://api.example.test/ ')

    await fetchDecomposition(8, 5)

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/api/math/decompose',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
