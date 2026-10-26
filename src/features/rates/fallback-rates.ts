export type RateSnapshot = {
  date: string
  fetchedAt: string
  cop: number
  pen: number
}

export const FALLBACK_RATES: RateSnapshot = {
  date: '2026-09-14',
  fetchedAt: '2026-09-14T12:00:00.000Z',
  cop: 4172.8,
  pen: 4.5528,
}
