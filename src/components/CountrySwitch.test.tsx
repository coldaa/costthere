import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CountrySwitch } from './CountrySwitch'

describe('CountrySwitch', () => {
  it('marks the current country and links to the other', () => {
    render(
      <MemoryRouter>
        <CountrySwitch country="colombia" />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Colombia' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Peru' })).toHaveAttribute('href', '/peru')
  })
})
