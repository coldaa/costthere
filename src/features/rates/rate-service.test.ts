import { describe, expect, it, vi } from 'vitest'
import {
  FALLBACK_RATES,
  loadRates,
  parseFrankfurterRates,
  readCachedRates,
} from './rate-service'

const SAMPLE_PAYLOAD = [
  { date: '2026-10-27', base: 'USD', quote: 'AUD', rate: 1.4241 },
  { date: '2026-10-27', base: 'USD', quote: 'CAD', rate: 1.401 },
  { date: '2026-10-27', base: 'USD', quote: 'COP', rate: 3154.42 },
  { date: '2026-10-27', base: 'USD', quote: 'EUR', rate: 0.89247 },
  { date: '2026-10-27', base: 'USD', quote: 'GBP', rate: 0.74813 },
  { date: '2026-10-27', base: 'USD', quote: 'JPY', rate: 157.57 },
  { date: '2026-10-27', base: 'USD', quote: 'PEN', rate: 3.4453 },
  { date: '2026-10-27', base: 'USD', quote: 'VND', rate: 25806 },
]

const PARSED = {
  date: '2026-10-27',
  fetchedAt: '2026-10-27T10:00:00.000Z',
  cop: 3154.42,
  pen: 3.4453,
  gbp: 0.74813,
  eur: 0.89247,
  cad: 1.401,
  aud: 1.4241,
  jpy: 157.57,
  vnd: 25806,
}

const CACHED = {
  date: '2026-09-13',
  fetchedAt: '2026-09-13T12:00:00.000Z',
  cop: 3100,
  pen: 3.4,
  gbp: 0.75,
  eur: 0.9,
  cad: 1.4,
  aud: 1.42,
  jpy: 150,
  vnd: 25000,
}

const POUND_CACHE = {
  date: '2026-09-14',
  fetchedAt: '2026-09-14T12:00:00.000Z',
  cop: 4172.8,
  pen: 4.5528,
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
  it('extracts dollar quotes for the local currencies and the other home currencies', () => {
    expect(parseFrankfurterRates(SAMPLE_PAYLOAD, '2026-10-27T10:00:00.000Z')).toEqual(PARSED)
  })

  it('rejects malformed or incomplete payloads', () => {
    expect(() => parseFrankfurterRates([], '2026-09-14T10:00:00.000Z')).toThrow()
    expect(() =>
      parseFrankfurterRates([{ date: '2026-09-14', quote: 'COP', rate: 0 }], '2026-09-14T10:00:00.000Z'),
    ).toThrow()
    expect(() =>
      parseFrankfurterRates(
        SAMPLE_PAYLOAD.filter((row) => row.quote !== 'JPY' && row.quote !== 'VND'),
        '2026-10-27T10:00:00.000Z',
      ),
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
      now: () => new Date('2026-10-27T10:00:00.000Z'),
    })

    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.frankfurter.dev/v2/rates?base=usd&quotes=cop,pen,gbp,eur,cad,aud,jpy,vnd',
      expect.anything(),
    )
    expect(state.status).toBe('live')
    expect(state.source).toBe('network')
    expect(state.snapshot).toEqual(PARSED)
    expect(readCachedRates(storage)?.date).toBe('2026-10-27')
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

  it('treats an empty rate list as a failed payload', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    })
    const cachedStorage = memoryStorage({
      'trip-money-rates': JSON.stringify(CACHED),
    })

    const cached = await loadRates({ fetchFn, storage: cachedStorage, online: true })

    expect(cached.status).toBe('offline')
    expect(cached.source).toBe('cache')
    expect(cached.snapshot).toEqual(CACHED)

    const bundled = await loadRates({ fetchFn, storage: memoryStorage(), online: true })

    expect(bundled.status).toBe('offline')
    expect(bundled.source).toBe('fallback')
    expect(bundled.snapshot).toEqual(FALLBACK_RATES)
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

  it('uses the bundled dollar rates when nothing has been cached yet', async () => {
    const storage = memoryStorage()
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline'))

    const state = await loadRates({ fetchFn, storage, online: false })

    expect(state.status).toBe('offline')
    expect(state.source).toBe('fallback')
    expect(state.snapshot).toEqual(FALLBACK_RATES)
    expect(state.snapshot?.cop).toBe(3154.42)
    expect(state.snapshot?.gbp).toBe(0.74813)
    expect(state.snapshot?.jpy).toBe(157.57)
    expect(state.snapshot?.vnd).toBe(25806)
  })

  it('ignores a cached snapshot that has no yen or dong quote', () => {
    const storage = memoryStorage({
      'trip-money-rates': JSON.stringify({
        date: '2026-09-13',
        fetchedAt: '2026-09-13T12:00:00.000Z',
        cop: 3100,
        pen: 3.4,
        gbp: 0.75,
        eur: 0.9,
        cad: 1.4,
        aud: 1.42,
      }),
    })

    expect(readCachedRates(storage)).toBeNull()
  })

  it('ignores a cached snapshot that has no home-currency quotes', async () => {
    const storage = memoryStorage({
      'trip-money-rates': JSON.stringify(POUND_CACHE),
    })
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline'))

    expect(readCachedRates(storage)).toBeNull()

    const state = await loadRates({ fetchFn, storage, online: false })

    expect(state.snapshot).toEqual(FALLBACK_RATES)
    expect(state.snapshot?.cop).not.toBe(POUND_CACHE.cop)
  })
})
