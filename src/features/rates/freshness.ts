import type { RateSource, RateStatus } from './rate-service'

export function formatRateDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function freshnessCopy(status: RateStatus, source: RateSource | null, date: string | undefined): string {
  if (!date) {
    return 'No exchange rate yet'
  }

  const dated = `Rate from ${formatRateDate(date)}`

  if (status === 'updating') return `Updating · ${dated}`
  if (status === 'live') return `Live · ${dated}`
  if (status === 'offline' && source === 'fallback') return `Saved snapshot · ${dated}`
  if (status === 'offline') return `Offline · ${dated}`
  return dated
}
