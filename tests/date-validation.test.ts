import { describe, expect, it } from 'vitest'
import { contractDateWindow, validateDateRange } from '../src/date-validation'

describe('contract date window', () => {
  const today = new Date('2025-06-15T12:00:00Z')

  it('contains the previous 30 complete days and excludes today', () => {
    expect(contractDateWindow(today)).toEqual({ earliest: '2025-05-16', latest: '2025-06-14' })
  })

  it('rejects dates outside the window before a request can be sent', () => {
    expect(validateDateRange('2025-05-15', '2025-06-14', today)[0]).toContain('on or after 2025-05-16')
    expect(validateDateRange('2025-06-14', '2025-06-15', today)[0]).toContain('on or before 2025-06-14')
  })

  it('rejects reversed ranges and accepts a valid range', () => {
    expect(validateDateRange('2025-06-10', '2025-06-01', today)[0]).toContain('on or before the end date')
    expect(validateDateRange('2025-06-01', '2025-06-10', today)).toEqual([])
  })
})
