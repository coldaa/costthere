// Travelpayouts partner links for eSIM offers. Each page that shows an offer
// has its own link, told apart by its sub id: the place slug, country-{slug}
// for the country page, and trip-{slug} for the trip page.

export const TRAVELPAYOUTS_LINKS_API = 'https://api.travelpayouts.com/links/v1/create'
export const TRAVELPAYOUTS_PROJECT = 598643
export const TRAVELPAYOUTS_MARKER = 803564
const BATCH_SIZE = 10

const COUNTRY_LINKS = [
  ['countryLink', 'country'],
  ['tripLink', 'trip'],
]

function partnerUrl(countrySlug) {
  return `https://www.airalo.com/${countrySlug}-esim`
}

export function offerLinkRequests(catalogue) {
  const withOffer = new Map(catalogue.countries.filter((country) => country.offer).map((country) => [country.slug, country]))
  const requests = []
  for (const country of withOffer.values()) {
    for (const [field, prefix] of COUNTRY_LINKS) {
      if (country.offer[field]) continue
      requests.push({ key: `country:${country.slug}:${field}`, subId: `${prefix}-${country.slug}`, url: partnerUrl(country.slug) })
    }
  }
  for (const place of catalogue.places) {
    if (place.offerLink || !withOffer.has(place.countrySlug)) continue
    requests.push({ key: `place:${place.slug}`, subId: place.slug, url: partnerUrl(place.countrySlug) })
  }
  return requests
}

function setLink(links, key, url) {
  const [kind, slug, field] = key.split(':')
  if (kind === 'place') {
    links.places[slug] = url
    return
  }
  links.countries[slug] = { ...links.countries[slug], [field]: url }
}

export async function createOfferLinks(requests, { token, fetch }) {
  const links = { places: {}, countries: {} }
  const failed = []
  for (let start = 0; start < requests.length; start += BATCH_SIZE) {
    const batch = requests.slice(start, start + BATCH_SIZE)
    let results = []
    try {
      const response = await fetch(TRAVELPAYOUTS_LINKS_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Access-Token': token },
        body: JSON.stringify({
          trs: TRAVELPAYOUTS_PROJECT,
          marker: TRAVELPAYOUTS_MARKER,
          shorten: true,
          links: batch.map((request) => ({ url: request.url, sub_id: request.subId })),
        }),
      })
      if (response.ok) results = (await response.json())?.result?.links ?? []
    } catch {
      results = []
    }
    batch.forEach((request, index) => {
      const result = results[index]
      if (result?.code === 'success' && /^https:\/\//.test(result.partner_url ?? '')) {
        setLink(links, request.key, result.partner_url)
      } else {
        failed.push(request.subId)
      }
    })
  }
  return { links, failed }
}

// Generated links fill gaps; a link committed to the catalogue always wins.
export function applyOfferLinks(catalogue, links) {
  if (!links) return catalogue
  return {
    ...catalogue,
    countries: catalogue.countries.map((country) => {
      const generated = links.countries?.[country.slug]
      if (!country.offer || !generated) return country
      return { ...country, offer: { ...generated, ...country.offer } }
    }),
    places: catalogue.places.map((place) => {
      const generated = links.places?.[place.slug]
      return place.offerLink || !generated ? place : { ...place, offerLink: generated }
    }),
  }
}
