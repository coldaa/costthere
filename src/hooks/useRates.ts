import { useCallback, useEffect, useState } from 'react'
import { FALLBACK_RATES, loadRates, readCachedRates, type RateState } from '../features/rates/rate-service'

function initialRates(): RateState {
  if (typeof window === 'undefined') {
    return { snapshot: FALLBACK_RATES, status: 'updating', source: 'fallback' }
  }

  const cached = readCachedRates(window.localStorage)
  return {
    snapshot: cached ?? FALLBACK_RATES,
    status: 'updating',
    source: cached ? 'cache' : 'fallback',
  }
}

export function useRates(): RateState {
  const [state, setState] = useState<RateState>(initialRates)

  const refresh = useCallback(async () => {
    setState((current) => ({ ...current, status: 'updating' }))
    const next = await loadRates()
    setState(next)
  }, [])

  useEffect(() => {
    void refresh()
    const onOnline = () => {
      void refresh()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [refresh])

  return state
}
