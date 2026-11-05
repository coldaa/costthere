import { afterEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { mountHomeCityPicker, mountHomeCountryPicker, mountHomeMenu } from './home-city'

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

const countryHtml = `
  <button type="button" class="home-country-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="home-country-menu">Pick a country to get started</button>
  <ul id="home-country-menu" role="listbox" hidden>
    <li><a href="/colombia" role="option">Colombia</a></li>
    <li><a href="/japan" role="option">Japan</a></li>
    <li><a href="/peru" role="option">Peru</a></li>
    <li><span role="option" aria-disabled="true">France Coming soon</span></li>
  </ul>
  <p>outside</p>
`

describe('mountHomeCountryPicker', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('opens Colombia, Japan, and Peru and leaves France unavailable', async () => {
    const user = userEvent.setup()
    document.body.innerHTML = countryHtml
    mountHomeCountryPicker()

    const trigger = document.querySelector('.home-country-trigger')
    const menu = document.getElementById('home-country-menu')
    expect(menu?.hidden).toBe(true)

    await user.click(trigger as HTMLElement)

    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    expect(menu?.hidden).toBe(false)
    expect(menu?.querySelector('[href="/colombia"]')).toBeTruthy()
    expect(menu?.querySelector('[href="/japan"]')).toBeTruthy()
    expect(menu?.querySelector('[href="/peru"]')).toBeTruthy()
    expect(menu?.querySelector('[href="/france"]')).toBeNull()
    expect(menu?.querySelectorAll('[aria-disabled="true"]')).toHaveLength(1)

    await user.keyboard('{Escape}')
    expect(menu?.hidden).toBe(true)
  })
})

const menuHtml = `
  <button type="button" class="home-menu-trigger" aria-expanded="false" aria-controls="home-menu-panel">Menu</button>
  <nav id="home-menu-panel" aria-label="Menu" hidden>
    <a href="/trip">My Trips</a>
    <a href="/colombia">Colombia prices</a>
    <a href="/peru">Peru prices</a>
  </nav>
  <p>outside</p>
`

describe('mountHomeMenu', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('opens the trip and price links, then closes', async () => {
    const user = userEvent.setup()
    document.body.innerHTML = menuHtml
    mountHomeMenu()

    const trigger = document.querySelector('.home-menu-trigger')
    const menu = document.getElementById('home-menu-panel')
    expect(menu?.hidden).toBe(true)

    await user.click(trigger as HTMLElement)
    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    expect(menu?.hidden).toBe(false)
    expect(menu?.querySelector('[href="/trip"]')?.textContent).toBe('My Trips')
    expect(menu?.querySelector('[href="/colombia"]')?.textContent).toBe('Colombia prices')
    expect(menu?.querySelector('[href="/peru"]')?.textContent).toBe('Peru prices')

    await user.click(document.querySelector('p') as HTMLElement)
    expect(menu?.hidden).toBe(true)

    await user.click(trigger as HTMLElement)
    await user.keyboard('{Escape}')
    expect(menu?.hidden).toBe(true)
  })
})
