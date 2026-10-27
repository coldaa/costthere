import { readHomeCurrency, type HomeCurrency } from '../converter/home-currency'
import { FALLBACK_RATES, type RateSnapshot } from '../rates/fallback-rates'

const CLOUD_CURRENCIES = ['EUR', 'COP', 'PEN', 'JPY', 'VND'] as const

export type CloudCurrency = (typeof CLOUD_CURRENCIES)[number]

const HOLD_MS = 1600
const PAUSE_MS = 2000

export function formatCloudHome(
  amount: number,
  from: CloudCurrency,
  home: HomeCurrency,
  rates: RateSnapshot,
): string | null {
  if (from === home) return null
  const fromPerUsd = perUsd(rates, from)
  if (fromPerUsd === 0) return null
  const value = Math.round(((amount * perUsd(rates, home)) / fromPerUsd) * 100) / 100
  const formatted = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: home,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
  return `= ${formatted}`
}

export function fillCloudHomes(root: ParentNode, home: HomeCurrency, rates: RateSnapshot): void {
  root.querySelectorAll('.price-cloud').forEach((node) => {
    if (!(node instanceof HTMLElement)) return
    const currency = node.dataset.cloudCurrency ?? ''
    const amount = Number(node.dataset.cloudAmount)
    const slot = node.querySelector('.price-cloud-home')
    if (!(slot instanceof HTMLElement) || !isCloudCurrency(currency) || !Number.isFinite(amount)) return
    const label = formatCloudHome(amount, currency, home, rates)
    if (!label) {
      node.classList.remove('price-cloud--converts')
      slot.textContent = ''
      return
    }
    slot.textContent = label
    node.classList.add('price-cloud--converts')
  })
}

export function startCloudShowcase(
  clouds: HTMLElement[],
  options: { canHover: boolean; reducedMotion: boolean },
): () => void {
  if (options.canHover || options.reducedMotion) return () => {}
  const targets = clouds.filter((cloud) => cloud.classList.contains('price-cloud--converts'))
  if (targets.length === 0) return () => {}

  let order = shuffled(targets.length)
  let cursor = 0
  let stopped = false
  let showing: HTMLElement | null = null
  let timer = 0

  const hide = () => {
    showing?.classList.remove('price-cloud--swap')
    showing = null
  }

  const showNext = () => {
    if (stopped) return
    hide()
    if (cursor >= order.length) {
      order = shuffled(targets.length)
      cursor = 0
    }
    const cloud = targets[order[cursor]]
    cursor += 1
    if (!cloud) return
    cloud.classList.add('price-cloud--swap')
    showing = cloud
    timer = window.setTimeout(() => {
      hide()
      timer = window.setTimeout(showNext, PAUSE_MS)
    }, HOLD_MS)
  }

  timer = window.setTimeout(showNext, PAUSE_MS)

  return () => {
    stopped = true
    window.clearTimeout(timer)
    hide()
  }
}

export function mountPriceClouds(root: ParentNode = document): void {
  const locale = navigator.language || 'en-US'
  fillCloudHomes(root, readHomeCurrency(localStorage, locale), FALLBACK_RATES)
  if (typeof window.matchMedia !== 'function') return
  const clouds = [...root.querySelectorAll('.price-cloud')].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  )
  startCloudShowcase(clouds, {
    canHover: window.matchMedia('(hover: hover)').matches,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  })
}

function isCloudCurrency(value: string): value is CloudCurrency {
  return (CLOUD_CURRENCIES as readonly string[]).includes(value)
}

function perUsd(rates: RateSnapshot, currency: CloudCurrency | HomeCurrency): number {
  if (currency === 'USD') return 1
  const quote = rates[currency.toLowerCase() as keyof RateSnapshot]
  return typeof quote === 'number' ? quote : 0
}

function shuffled(count: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index)
  for (let index = count - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    const current = order[index]
    order[index] = order[swap]
    order[swap] = current
  }
  return order
}
