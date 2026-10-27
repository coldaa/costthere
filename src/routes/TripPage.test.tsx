import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { TripPage } from './TripPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({
    snapshot: FALLBACK_RATES,
    status: 'live',
    source: 'network',
  }),
}))

function renderTrip(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trip" element={<TripPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TripPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('copies the current URL when Send this trip is tapped, even if share exists', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    })

    renderTrip('/trip?stops=bogota')
    await user.click(screen.getByRole('button', { name: 'Send this trip' }))

    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(share).toHaveBeenCalledWith({ url: window.location.href, title: 'Colombia trip' })
  })

  it('keeps Edit trip beside the Colombia trip heading', () => {
    renderTrip('/trip?stops=bogota')

    const heading = screen.getByRole('heading', { name: 'Colombia trip' })
    const edit = screen.getByRole('button', { name: 'Edit trip' })
    expect(heading.nextElementSibling).toBe(edit)
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
  })
})
