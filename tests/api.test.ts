import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createReceiptJob, searchArchive, searchReceipts } from '../src/api'

afterEach(() => vi.unstubAllGlobals())

describe('backend API client', () => {
  it('starts a job with only the contract fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'job-1' }) })
    vi.stubGlobal('fetch', fetchMock)

    await createReceiptJob('structure-1', '2025-06-01', '2025-06-02')

    const [, options] = fetchMock.mock.calls[0]
    expect(JSON.parse(options.body)).toEqual({
      structure_id: 'structure-1',
      from: '2025-06-01',
      to: '2025-06-02',
      idempotency_key: 'receipt-structure-1-2025-06-01-2025-06-02',
    })
    expect(options.headers).not.toHaveProperty('Authorization')
  })

  it('encodes archive search filters as query parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], meta: { count: 0 } }) })
    vi.stubGlobal('fetch', fetchMock)

    await searchArchive('structure/1', '2025-06-01', '2025-06-02', 'ABC 123')

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/archive?structure_id=structure%2F1&from=2025-06-01&to=2025-06-02&limit=100&protocol=ABC+123')
  })

  it('sends the content query without trailing whitespace', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], meta: { count: 0 } }) })
    vi.stubGlobal('fetch', fetchMock)

    await searchReceipts('structure-1', '  rossi  ', 5)

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/search?structure_id=structure-1&query=rossi&limit=5')
  })

  it('surfaces the disabled code so the UI can explain it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'search_disabled', detail: 'Vector search is not enabled for this structure.' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchReceipts('structure-1', 'rossi')).rejects.toBeInstanceOf(ApiError)
    await expect(searchReceipts('structure-1', 'rossi')).rejects.toMatchObject({ status: 403, code: 'search_disabled' })
  })
})
