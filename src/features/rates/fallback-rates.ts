export type RateSnapshot = {
  date: string
  fetchedAt: string
  cop: number
  pen: number
  gbp: number
  eur: number
  cad: number
  aud: number
  jpy: number
  vnd: number
}

export const FALLBACK_RATES: RateSnapshot = {
  date: '2026-10-27',
  fetchedAt: '2026-10-27T12:00:00.000Z',
  cop: 3154.42,
  pen: 3.4453,
  gbp: 0.74813,
  eur: 0.89247,
  cad: 1.401,
  aud: 1.4241,
  jpy: 157.57,
  vnd: 25806,
}
