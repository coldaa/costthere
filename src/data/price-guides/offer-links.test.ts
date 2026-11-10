import { describe, expect, it, vi } from 'vitest'
import { applyOfferLinks, createOfferLinks, offerLinkRequests } from '../../../scripts/offer-links.mjs'

const peru = {
  slug: 'peru',
  name: 'Peru',
  offer: { partner: 'Airalo', product: 'eSIM', countryLink: 'https://airalo.tpo.lv/peru-country' },
}
const japan = { slug: 'japan', name: 'Japan', offer: { partner: 'Airalo', product: 'eSIM' } }
const vietnam = { slug: 'vietnam', name: 'Vietnam' }
const catalogue = {
  countries: [peru, japan, vietnam],
  places: [
    { slug: 'cusco', countrySlug: 'peru', offerLink: 'https://airalo.tpo.lv/cusco' },
    { slug: 'lima', countrySlug: 'peru' },
    { slug: 'niseko', countrySlug: 'japan' },
    { slug: 'hanoi', countrySlug: 'vietnam' },
  ],
}

function apiReply(links: { url: string; sub_id?: string }[], failed = new Set<string>()) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      code: 'success',
      status: 200,
      result: {
        links: links.map((link) =>
          failed.has(link.sub_id ?? '')
            ? { url: link.url, code: 'failed', message: "can't create partner link", partner_url: '' }
            : { url: link.url, code: 'success', partner_url: `https://airalo.tpo.lv/${link.sub_id}` },
        ),
      },
    }),
  }
}

describe('eSIM offer links', () => {
  it('asks for every missing link in a country with an offer, each with its own sub id', () => {
    expect(offerLinkRequests(catalogue)).toEqual([
      { key: 'country:peru:tripLink', subId: 'trip-peru', url: 'https://www.airalo.com/peru-esim' },
      { key: 'country:japan:countryLink', subId: 'country-japan', url: 'https://www.airalo.com/japan-esim' },
      { key: 'country:japan:tripLink', subId: 'trip-japan', url: 'https://www.airalo.com/japan-esim' },
      { key: 'place:lima', subId: 'lima', url: 'https://www.airalo.com/peru-esim' },
      { key: 'place:niseko', subId: 'niseko', url: 'https://www.airalo.com/japan-esim' },
    ])
  })

  it('creates short partner links in batches of ten, with the token in the header', async () => {
    const requests = Array.from({ length: 12 }, (_, index) => ({
      key: `place:p${index}`,
      subId: `p${index}`,
      url: 'https://www.airalo.com/peru-esim',
    }))
    const fetch = vi.fn(async (_url: string, init: { body: string }) => apiReply(JSON.parse(init.body).links))

    const { links, failed } = await createOfferLinks(requests, { token: 'secret', fetch })

    expect(fetch).toHaveBeenCalledTimes(2)
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.travelpayouts.com/links/v1/create')
    expect(init).toMatchObject({ method: 'POST', headers: { 'X-Access-Token': 'secret' } })
    const body = JSON.parse(init.body)
    expect(body).toMatchObject({ trs: 598643, marker: 803564, shorten: true })
    expect(body.links).toHaveLength(10)
    expect(body.links[0]).toEqual({ url: 'https://www.airalo.com/peru-esim', sub_id: 'p0' })
    expect(links.places.p11).toBe('https://airalo.tpo.lv/p11')
    expect(failed).toEqual([])
  })

  it('leaves out links the API could not create, and names them', async () => {
    const fetch = vi.fn(async (_url: string, init: { body: string }) =>
      apiReply(JSON.parse(init.body).links, new Set(['niseko'])),
    )
    const { links, failed } = await createOfferLinks(offerLinkRequests(catalogue), { token: 'secret', fetch })

    expect(links).toEqual({
      places: { lima: 'https://airalo.tpo.lv/lima' },
      countries: {
        peru: { tripLink: 'https://airalo.tpo.lv/trip-peru' },
        japan: { countryLink: 'https://airalo.tpo.lv/country-japan', tripLink: 'https://airalo.tpo.lv/trip-japan' },
      },
    })
    expect(failed).toEqual(['niseko'])
  })

  it('keeps going without a batch the API rejected', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }))
    const { links, failed } = await createOfferLinks(offerLinkRequests(catalogue), { token: 'bad', fetch })
    expect(links).toEqual({ places: {}, countries: {} })
    expect(failed).toHaveLength(5)
  })

  it('fills generated links in without replacing a committed one', () => {
    const merged = applyOfferLinks(catalogue, {
      places: { lima: 'https://airalo.tpo.lv/lima', cusco: 'https://airalo.tpo.lv/other' },
      countries: { peru: { countryLink: 'https://airalo.tpo.lv/other', tripLink: 'https://airalo.tpo.lv/trip-peru' } },
    })
    expect(merged.places.find((place) => place.slug === 'cusco')?.offerLink).toBe('https://airalo.tpo.lv/cusco')
    expect(merged.places.find((place) => place.slug === 'lima')?.offerLink).toBe('https://airalo.tpo.lv/lima')
    expect(merged.countries.find((country) => country.slug === 'peru')?.offer).toMatchObject({
      countryLink: 'https://airalo.tpo.lv/peru-country',
      tripLink: 'https://airalo.tpo.lv/trip-peru',
    })
    expect(catalogue.places[1]).not.toHaveProperty('offerLink')
  })
})
