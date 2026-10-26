import { describe, expect, it, vi } from 'vitest'
import {
  FALLBACK_RATES,
  loadRates,
  parseFrankfurterRates,
  readCachedRates,
} from './rate-service'

const SAMPLE_PAYLOAD = [
  { date: '2026-09-14', base: 'GBP', quote: 'COP', rate: 4172.8 },
  { date: '2026-09-14', base: 'GBP', quote: 'PEN', rate: 4.5528 },
]

const CACHED = {
  date: '2026-09-13',
  fetchedAt: '2026-09-13T12:00:00.000Z',
  cop: 4100,
  pen: 4.4,
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

describe('parseFrankfurterRates', () => {
  it('extracts COP and PEN rates with the provider date', () => {
    expect(parseFrankfurterRates(SAMPLE_PAYLOAD, '2026-09-14T10:00:00.000Z')).toEqual({
      date: '2026-09-14',
      fetchedAt: '2026-09-14T10:00:00.000Z',
      cop: 4172.8,
      pen: 4.5528,
    })
  })

  it('rejects malformed or incomplete payloads', () => {
    expect(() => parseFrankfurterRates([], '2026-09-14T10:00:00.000Z')).toThrow()
    expect(() =>
      parseFrankfurterRates([{ date: '2026-09-14', quote: 'COP', rate: 0 }], '2026-09-14T10:00:00.000Z'),
    ).toThrow()
  })
})

describe('loadRates', () => {
  it('stores a fresh network snapshot as live', async () => {
    const storage = memoryStorage()
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SAMPLE_PAYLOAD,
    })

    const state = await loadRates({
      fetchFn,
      storage,
      online: true,
      now: () => new Date('2026-09-14T10:00:00.000Z'),
    })

    expect(state.status).toBe('live')
    expect(state.source).toBe('network')
    expect(state.snapshot?.cop).toBe(4172.8)
    expect(readCachedRates(storage)?.date).toBe('2026-09-14')
  })

  it('keeps the cached rate when the network fails', async () => {
    const storage = memoryStorage({
      'trip-money-rates': JSON.stringify(CACHED),
    })
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline'))

    const state = await loadRates({ fetchFn, storage, online: true })

    expect(state.status).toBe('offline')
    expect(state.source).toBe('cache')
    expect(state.snapshot).toEqual(CACHED)
  })

  it('keeps the cached rate when the payload is malformed', async () => {
    const storage = memoryStorage({
      'trip-money-rates': JSON.stringify(CACHED),
    })
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ nonsense: true }],
    })

    const state = await loadRates({ fetchFn, storage, online: true })

    expect(state.status).toBe('offline')
    expect(state.snapshot).toEqual(CACHED)
  })

  it('uses the bundled fallback when nothing has been cached yet', async () => {
    const storage = memoryStorage()
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline'))

    const state = await loadRates({ fetchFn, storage, online: false })

    expect(state.status).toBe('offline')
    expect(state.source).toBe('fallback')
    expect(state.snapshot).toEqual(FALLBACK_RATES)
  })
})
