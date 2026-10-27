import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { destinationsForCountry } from '../features/trip/itinerary'
import { DestinationPicker } from './DestinationPicker'

describe('DestinationPicker', () => {
  it('opens a custom list and reports the chosen stop', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <DestinationPicker
        destinations={destinationsForCountry('colombia')}
        value="bogota"
        onChange={onChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Price guide Bogotá' }))
    await user.click(screen.getByRole('option', { name: 'Palomino' }))

    expect(onChange).toHaveBeenCalledWith('palomino')
  })

  it('does not fall back to the first city when nothing is selected', () => {
    render(
      <DestinationPicker
        destinations={destinationsForCountry('colombia')}
        value={null}
        onChange={() => {}}
      />,
    )

    expect(screen.getByRole('button', { name: 'Price guide Choose a guide' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Price guide Bogotá' })).not.toBeInTheDocument()
  })
})
