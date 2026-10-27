import { mountPriceClouds } from './features/home/price-clouds'
import { formatTripCities, formatTripSpan, tripPath } from './features/trip/colombia-trip'
import { readStoredTrip } from './features/trip/trip-storage'
import { mountHomeCityPicker, mountHomeCountryPicker, mountHomeMenu } from './home-city'

export function mountSavedTrip(root: ParentNode = document): void {
  const mount = root.querySelector('#saved-trip')
  if (!(mount instanceof HTMLElement)) return

  const stored = readStoredTrip()
  if (stored.state !== 'ok') return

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

  const card = document.createElement('a')
  card.className = 'trip-prompt'
  card.href = tripPath(stored.trip)
  card.append(title, copy)

  mount.replaceChildren(card)
  mount.hidden = false
}

mountSavedTrip()
mountHomeCityPicker()
mountHomeCountryPicker()
mountHomeMenu()
mountPriceClouds()
