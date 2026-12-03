import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiRequest, clearToken, setToken } from './client'

function mockFetch(status, body) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearToken()
})

describe('apiRequest', () => {
  it('sends the saved token as a bearer header', async () => {
    setToken('abc123')
    const fetchMock = mockFetch(200, { ok: true })

    await apiRequest('/api/anything')

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer abc123')
  })

  it('throws an ApiError carrying the server message', async () => {
    mockFetch(401, { detail: 'Incorrect email or password' })

    const request = apiRequest('/api/auth/login')

    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({
      status: 401,
      message: 'Incorrect email or password',
    })
  })

  it('joins validation messages into one sentence', async () => {
    mockFetch(422, { detail: [{ msg: 'First problem' }, { msg: 'Second problem' }] })

    await expect(apiRequest('/x')).rejects.toMatchObject({
      message: 'First problem. Second problem',
    })
  })

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))

    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 0 })
  })

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204 }))

    expect(await apiRequest('/x', { method: 'DELETE' })).toBeNull()
  })

  it('lets the browser set the content type for file uploads', async () => {
    const fetchMock = mockFetch(201, { id: 1 })
    const formData = new FormData()
    formData.append('file', new Blob(['x']), 'a.pdf')

    await apiRequest('/api/resumes', { method: 'POST', formData })

    const options = fetchMock.mock.calls[0][1]
    expect(options.body).toBe(formData)
    expect(options.headers['Content-Type']).toBeUndefined()
  })
})