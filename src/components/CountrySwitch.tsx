import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import type { Country } from '../features/trip/itinerary'

function navigateWithTransition(navigate: ReturnType<typeof useNavigate>, to: string) {
  const go = () => navigate(to)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduced || typeof document.startViewTransition !== 'function') {
    go()
    return
  }

  document.startViewTransition(() => {
    flushSync(go)
  })
}

export function CountrySwitch({ country }: { country: Country }) {
  const navigate = useNavigate()

  return (
    <nav className="country-switch" aria-label="Country" data-selected={country}>
      <Link
        to="/colombia"
        aria-current={country === 'colombia' ? 'page' : undefined}
        onClick={(event) => {
          if (country === 'colombia' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
            return
          }
          event.preventDefault()
          navigateWithTransition(navigate, '/colombia')
        }}
      >
        Colombia
      </Link>
      <Link
        to="/peru"
        aria-current={country === 'peru' ? 'page' : undefined}
        onClick={(event) => {
          if (country === 'peru' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
            return
          }
          event.preventDefault()
          navigateWithTransition(navigate, '/peru')
        }}
      >
        Peru
      </Link>
    </nav>
  )
}
