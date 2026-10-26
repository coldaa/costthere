import type { RateSource, RateStatus } from '../features/rates/rate-service'
import { freshnessCopy } from '../features/rates/freshness'

type FreshnessBannerProps = {
  status: RateStatus
  source: RateSource | null
  date?: string
}

export function FreshnessBanner({ status, source, date }: FreshnessBannerProps) {
  return (
    <p className={`freshness freshness-${status}`} role="status">
      {freshnessCopy(status, source, date)}
    </p>
  )
}
