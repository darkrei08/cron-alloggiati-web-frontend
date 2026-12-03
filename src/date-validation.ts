function utcDate(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function addDays(date: Date, amount: number): Date {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + amount)
  return result
}

function toIsoDate(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export interface DateWindow {
  earliest: string
  latest: string
}

/** The official window contains 30 complete days and excludes the current day. */
export function contractDateWindow(today = new Date()): DateWindow {
  const end = addDays(utcDate(today), -1)
  return { earliest: toIsoDate(addDays(end, -29)), latest: toIsoDate(end) }
}

export function validateDateRange(from: string, to: string, today = new Date()): string[] {
  const { earliest, latest } = contractDateWindow(today)
  const errors: string[] = []

  if (!from || !to) errors.push('Choose both a start and end date.')
  if (from && from < earliest) errors.push(`The start date must be on or after ${earliest}.`)
  if (to && to > latest) errors.push(`The end date must be on or before ${latest}; the current day is not available.`)
  if (from && to && from > to) errors.push('The start date must be on or before the end date.')

  return errors
}
