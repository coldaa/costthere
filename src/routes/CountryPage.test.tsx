import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { CountryPage } from './CountryPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({
    snapshot: FALLBACK_RATES,
    status: 'live',
    source: 'network',
  }),
}))

describe('CountryPage', () => {
  it('links each price guide to that city page', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <CountryPage country="colombia" />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /^Price guide/ }))

    expect(screen.getByRole('option', { name: 'Bogotá' })).toHaveAttribute('href', '/colombia/bogota')
    expect(screen.getByRole('option', { name: 'Palomino' })).toHaveAttribute('href', '/colombia/palomino')
  })
})
