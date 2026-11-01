import { mountPriceClouds } from './features/home/price-clouds'
import { formatTripCities, formatTripSpan, tripPath } from './features/trip/colombia-trip'
import { readStoredTrip } from './features/trip/trip-storage'
import { mountHomeCityPicker, mountHomeCountryPicker, mountHomeMenu } from './home-city'

export function mountSavedTrip(root: ParentNode = document): void {
  const mount = root.querySelector('#saved-trip')
  if (!(mount instanceof HTMLElement)) return

  const stored = readStoredTrip()
  if (stored.state !== 'ok') return

  const mark = document.createElement('span')
  mark.className = 'trip-prompt-mark'
  mark.setAttribute('aria-hidden', 'true')
  const icon = document.createElement('img')
  icon.src = '/plan-trip.png'
  icon.alt = ''
  icon.width = 48
  icon.height = 48
  mark.append(icon)

  const title = document.createElement('span')
  title.className = 'trip-prompt-title'
  title.textContent = 'View your trip'

  const dates = document.createElement('span')
  dates.textContent = formatTripSpan(stored.trip)

  const cities = document.createElement('span')
  cities.textContent = formatTripCities(stored.trip)

  const copy = document.createElement('span')
  copy.className = 'trip-prompt-copy'
  copy.append(dates, cities)

  const text = document.createElement('span')
  text.className = 'trip-prompt-text'
  text.append(title, copy)

  const card = document.createElement('a')
  card.className = 'trip-prompt'
  card.href = tripPath(stored.trip)
  card.append(mark, text)

  mount.replaceChildren(card)
  mount.hidden = false
}

mountSavedTrip()
mountHomeCityPicker()
mountHomeCountryPicker()
mountHomeMenu()
mountPriceClouds()
