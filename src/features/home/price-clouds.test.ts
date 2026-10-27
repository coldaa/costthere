import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOME_CURRENCY_KEY } from '../converter/home-currency'
import { FALLBACK_RATES } from '../rates/fallback-rates'
import { fillCloudHomes, formatCloudHome, mountPriceClouds, startCloudShowcase } from './price-clouds'

const PARIS = `<div class="price-cloud" data-cloud-amount="4" data-cloud-currency="EUR">
  <strong class="price-cloud-tag"><span class="price-cloud-local">€4</span><span class="price-cloud-home"></span></strong>
</div>`

const TOKYO = `<div class="price-cloud" data-cloud-amount="180" data-cloud-currency="JPY">
  <strong class="price-cloud-tag"><span class="price-cloud-local">¥180</span><span class="price-cloud-home"></span></strong>
</div>`

function showing() {
  return [...document.querySelectorAll('.price-cloud--swap')]
}

describe('formatCloudHome', () => {
  it('converts a euro price into pounds', () => {
    expect(formatCloudHome(4, 'EUR', 'GBP', FALLBACK_RATES)).toBe('= £3.35')
  })

  it('converts yen into pounds', () => {
    expect(formatCloudHome(180, 'JPY', 'GBP', FALLBACK_RATES)).toBe('= £0.85')
  })

  it('converts dong into pounds', () => {
    expect(formatCloudHome(45000, 'VND', 'GBP', FALLBACK_RATES)).toBe('= £1.30')
  })

  it('leaves a price that is already in the home currency', () => {
    expect(formatCloudHome(4, 'EUR', 'EUR', FALLBACK_RATES)).toBeNull()
  })
})

describe('fillCloudHomes', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('writes the home amount and skips a cloud already in that currency', () => {
    document.body.innerHTML = PARIS + TOKYO

    fillCloudHomes(document, 'EUR', FALLBACK_RATES)

    const [paris, tokyo] = [...document.querySelectorAll('.price-cloud')]
    expect(paris.classList.contains('price-cloud--converts')).toBe(false)
    expect(paris.querySelector('.price-cloud-home')?.textContent).toBe('')
    expect(tokyo.classList.contains('price-cloud--converts')).toBe(true)
    expect(tokyo.querySelector('.price-cloud-home')?.textContent).toBe('= €1.02')
  })
})

describe('startCloudShowcase', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('slides one convertible cloud at a time, then the next after a pause', () => {
    vi.useFakeTimers()
    document.body.innerHTML = PARIS + TOKYO
    fillCloudHomes(document, 'GBP', FALLBACK_RATES)
    const clouds = [...document.querySelectorAll('.price-cloud')].filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    )

    const stop = startCloudShowcase(clouds, { canHover: false, reducedMotion: false })

    expect(showing()).toHaveLength(0)
    vi.advanceTimersByTime(2000)
    expect(showing()).toHaveLength(1)
    const first = showing()[0]
    vi.advanceTimersByTime(1600)
    expect(showing()).toHaveLength(0)
    vi.advanceTimersByTime(2000)
    expect(showing()).toHaveLength(1)
    expect(showing()[0]).not.toBe(first)
    stop()
    expect(showing()).toHaveLength(0)
  })

  it('stays still when the pointer can hover or motion is reduced', () => {
    vi.useFakeTimers()
    document.body.innerHTML = PARIS + TOKYO
    fillCloudHomes(document, 'GBP', FALLBACK_RATES)
    const clouds = [...document.querySelectorAll('.price-cloud')].filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    )

    startCloudShowcase(clouds, { canHover: true, reducedMotion: false })
    startCloudShowcase(clouds, { canHover: false, reducedMotion: true })
    vi.advanceTimersByTime(10000)

    expect(showing()).toHaveLength(0)
  })
})

describe('mountPriceClouds', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('fills pound amounts from the bundled rates and does not fetch', () => {
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    document.body.innerHTML = PARIS
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    mountPriceClouds(document)

    expect(document.querySelector('.price-cloud-home')?.textContent).toBe('= £3.35')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
