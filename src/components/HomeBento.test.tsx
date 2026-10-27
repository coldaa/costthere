import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { HomeBento } from './HomeBento'

describe('HomeBento', () => {
  it('puts the landing features in the bento', () => {
    render(<HomeBento />)

    expect(screen.getByRole('heading', { name: 'Bring the right amount' })).toBeInTheDocument()
    expect(screen.getByText(/draw roughly the right amount of cash/)).toBeInTheDocument()
    expect(screen.getByText(/Add your dates and the cities you're visiting/)).toBeInTheDocument()
    expect(screen.getByText(/Send one link and everyone on the trip sees the same cities/)).toBeInTheDocument()
    expect(screen.getByText(/verifying the figures/)).toBeInTheDocument()
    expect(screen.getAllByText('dollars')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Works offline' })).toBeInTheDocument()
    expect(screen.getByText('Coffee')).toBeInTheDocument()
    expect(screen.getByText('Casual lunch')).toBeInTheDocument()
    expect(screen.getByText('Typical dinner')).toBeInTheDocument()
    expect(screen.queryByText(/COP/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See Colombia' })).toHaveAttribute('href', '/colombia')
    expect(screen.getByRole('link', { name: 'Cusco guide' })).toHaveAttribute('href', '/peru/cusco')
  })
})
