import { afterEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { mountHomeCityPicker } from './home-city'

const pickerHtml = `
  <h2>
    A day in
    <button type="button" class="home-city-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="home-city-menu">Cartagena</button>
  </h2>
  <ul class="destination-menu" id="home-city-menu" role="listbox" hidden>
    <li><a href="/colombia/bogota" role="option">Bogotá</a></li>
    <li><a href="/colombia/cartagena" role="option" aria-selected="true">Cartagena</a></li>
    <li><a href="/peru/lima" role="option">Lima</a></li>
  </ul>
  <p>outside</p>
`

describe('mountHomeCityPicker', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('opens the city menu and keeps Cartagena as the example', async () => {
    const user = userEvent.setup()
    document.body.innerHTML = pickerHtml
    mountHomeCityPicker()

    const trigger = document.querySelector('.home-city-trigger')
    const menu = document.getElementById('home-city-menu')
    expect(menu?.hidden).toBe(true)

    await user.click(trigger as HTMLElement)

    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    expect(menu?.hidden).toBe(false)
    expect(document.querySelector('[href="/peru/lima"]')).toBeTruthy()
    expect(document.querySelector('[aria-selected="true"]')?.textContent).toBe('Cartagena')
  })

  it('closes on Escape and on a click outside', async () => {
    const user = userEvent.setup()
    document.body.innerHTML = pickerHtml
    mountHomeCityPicker()

    const trigger = document.querySelector('.home-city-trigger') as HTMLElement
    const menu = document.getElementById('home-city-menu')
    await user.click(trigger)
    expect(menu?.hidden).toBe(false)

    await user.keyboard('{Escape}')
    expect(menu?.hidden).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await user.click(trigger)
    await user.click(document.querySelector('p') as HTMLElement)
    expect(menu?.hidden).toBe(true)
  })
})
