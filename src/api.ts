export type JobState = 'pending' | 'running' | 'succeeded' | 'skipped' | 'permanent_failure'
export type VerificationStatus = 'verified' | 'corrupt' | 'unverified'

export interface Structure {
  id: string
  display_name: string
  apartment_ids: string[]
  // This is an opaque backend reference. It is intentionally not shown or used by the UI.
  vault_reference: string
}

export interface Job {
  id: string
  structure_id: string
  state: JobState
  from: string
  to: string
  contract_version: '0.1.0'
  resume_cursor?: string | null
  last_error_code?: string | null
}

export interface ArchiveEntry {
  structure_id: string
  receipt_date: string
  protocol?: string | null
  sha256: string
  verification_status: VerificationStatus
}

export interface SearchHit {
  receipt_date: string
  sha256: string
  chunk: number
  score: number
  text: string
}

interface Collection<T> {
  data: T[]
  meta: { contract_version: '0.1.0'; count: number }
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
    },
  })

  if (!response.ok) {
    let problem: { detail?: string; title?: string; code?: string } = {}
    try {
      problem = await response.json() as typeof problem
    } catch {
      // Keep the HTTP status useful when the service did not return a problem document.
    }
    throw new ApiError(problem.detail || problem.title || `Request failed (${response.status})`, response.status, problem.code)
  }

  return response.json() as Promise<T>
}

export function listStructures(): Promise<Collection<Structure>> {
  return request<Collection<Structure>>('/api/v1/structures')
}

export function createReceiptJob(structureId: string, from: string, to: string): Promise<Job> {
  const idempotencyKey = `receipt-${structureId}-${from}-${to}`
  return request<Job>('/api/v1/jobs', {
    method: 'POST',
    body: JSON.stringify({ structure_id: structureId, from, to, idempotency_key: idempotencyKey }),
  })
}

export function getJob(jobId: string): Promise<Job> {
  return request<Job>(`/api/v1/jobs/${encodeURIComponent(jobId)}`)
}

export function searchArchive(structureId: string, from: string, to: string, protocol = ''): Promise<Collection<ArchiveEntry>> {
  const query = new URLSearchParams({ structure_id: structureId, from, to, limit: '100' })
  if (protocol.trim()) query.set('protocol', protocol.trim())
  return request<Collection<ArchiveEntry>>(`/api/v1/archive?${query.toString()}`)
}

/** Optional content search. The backend answers 404/403 until it is enabled. */
export function searchReceipts(structureId: string, query: string, limit = 10): Promise<Collection<SearchHit>> {
  const params = new URLSearchParams({ structure_id: structureId, query: query.trim(), limit: String(limit) })
  return request<Collection<SearchHit>>(`/api/v1/search?${params.toString()}`)
}
