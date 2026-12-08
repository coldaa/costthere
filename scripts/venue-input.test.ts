import { describe, expect, it } from 'vitest'
import { actorInput, cleanUrl, findPlace, isMenuImage, ratingScreen, readArgs, unknownInputFields, venueRows } from './venue-input.mjs'

const hakuba = { place: { name: 'Hakuba' }, country: { name: 'Japan' } }

describe('venue input', () => {
  it('reads a place, named venues and a $2 default cap', () => {
    expect(readArgs(['japan/hakuba', '--venue', 'Calico Hakuba'])).toMatchObject({
      place: 'japan/hakuba',
      venues: ['Calico Hakuba'],
      maxUsd: 2,
      dataset: null,
      printInput: false,
    })
    expect(readArgs(['peru/huacachina', '--max-usd', '0.5', '--images', '0'])).toMatchObject({ maxUsd: 0.5, images: 0 })
    expect(() => readArgs(['hakuba'])).toThrow('<country>/<slug>')
    expect(() => readArgs(['japan/hakuba', '--max-usd', '0'])).toThrow('--max-usd')
  })

  it('finds only a published place', () => {
    const catalogue = {
      countries: [{ slug: 'japan', name: 'Japan' }],
      places: [{ countrySlug: 'japan', slug: 'hakuba', name: 'Hakuba' }],
    }
    expect(findPlace(catalogue, 'japan/hakuba').place.name).toBe('Hakuba')
    expect(() => findPlace(catalogue, 'japan/zao')).toThrow('not a published place')
  })

  it('searches restaurants, cafés and each named venue, and asks for no reviews', () => {
    const input = actorInput(hakuba, { venues: ['Calico Hakuba'], perSearch: 20, images: 0 })
    expect(input.searchStringsArray).toEqual(['restaurant', 'cafe', 'Calico Hakuba'])
    expect(input.locationQuery).toBe('Hakuba, Japan')
    expect(input.maxReviews).toBe(0)
    expect(input.scrapeReviewsPersonalData).toBe(false)
    expect(input.scrapeImageAuthors).toBe(false)
  })

  it("uses only fields the actor's input schema names", () => {
    const schema = {
      properties: Object.fromEntries(
        [
          'searchStringsArray',
          'locationQuery',
          'maxCrawledPlacesPerSearch',
          'language',
          'maxReviews',
          'scrapeReviewsPersonalData',
          'maxImages',
          'scrapeImageAuthors',
        ].map((field) => [field, {}]),
      ),
    }
    expect(unknownInputFields(actorInput(hakuba), schema)).toEqual([])
    expect(unknownInputFields({ ...actorInput(hakuba), maxReviewsPerPlace: 1 }, schema)).toEqual(['maxReviewsPerPlace'])
  })

  it('counts an image as a menu photo only when the data says so', () => {
    expect(isMenuImage({ imageUrl: 'https://example.com/a.jpg', category: 'Menu' })).toBe(true)
    expect(isMenuImage({ imageUrl: 'https://example.com/a.jpg', category: 'Food & drink' })).toBe(false)
    expect(isMenuImage('https://example.com/a.jpg')).toBe(false)
  })

  it('drops tracking parameters from links', () => {
    expect(cleanUrl('https://www.instagram.com/locary_hakuba/?igsh=abc&utm_source=qr')).toBe(
      'https://www.instagram.com/locary_hakuba/',
    )
    expect(cleanUrl('https://www.facebook.com/profile.php?id=100063733533593')).toBe(
      'https://www.facebook.com/profile.php?id=100063733533593',
    )
    expect(cleanUrl('not a url')).toBeNull()
  })

  it('keeps one row per place with the link fields, and no review text or reviewer names', () => {
    const calico = {
      title: 'Calico',
      categoryName: 'Restaurant',
      placeId: 'ChIJe_j0R9zR918RMhKzKG_0pHQ',
      url: 'https://www.google.com/maps/search/?api=1&query=Calico&query_place_id=ChIJe_j0R9zR918RMhKzKG_0pHQ',
      price: '¥2,000–3,000',
      reviewsCount: 387,
      totalScore: 4.6,
      website: 'https://www.calicosocial.co/',
      imageCategories: ['All', 'Menu', 'Food & drink'],
      imageUrls: ['https://lh3.googleusercontent.com/a'],
      images: [{ imageUrl: 'https://lh3.googleusercontent.com/menu', category: 'Menu', uploadedAt: '2026-10-16' }],
      reviews: [{ name: 'A Reviewer', text: 'Great smash burger for 1,800 yen' }],
      updatesFromCustomers: [{ text: 'Menu photo', postedBy: { name: 'Another Reviewer' } }],
      searchString: 'Calico Hakuba',
    }
    const rows = venueRows([
      calico,
      { ...calico, searchString: 'restaurant' },
      { title: 'UP Cafe', placeId: 'x', reviewsCount: null, permanentlyClosed: true },
    ])
    expect(rows).toEqual([
      {
        name: 'Calico',
        category: 'Restaurant',
        placeId: 'ChIJe_j0R9zR918RMhKzKG_0pHQ',
        googleMapsUrl: calico.url,
        price: '¥2,000–3,000',
        ratingCount: 387,
        screen: 'passed',
        website: 'https://www.calicosocial.co/',
        menuUrl: null,
        menuPhotos: [{ url: 'https://lh3.googleusercontent.com/menu', uploadedAt: '2026-10-16' }],
        menuPhotoTab: true,
        closed: null,
        searchString: 'Calico Hakuba',
      },
      expect.objectContaining({ name: 'UP Cafe', closed: 'permanently', menuPhotoTab: false }),
    ])
    const written = JSON.stringify(rows)
    expect(written).not.toContain('Reviewer')
    expect(written).not.toContain('smash burger')
    expect(written).not.toContain('4.6')
  })

  it('screens a venue on its rating without keeping the score', () => {
    expect(ratingScreen({ totalScore: 4.6, reviewsCount: 387 })).toBe('passed')
    expect(ratingScreen({ totalScore: 4.0, reviewsCount: 50 })).toBe('passed')
    expect(ratingScreen({ totalScore: 4.9, reviewsCount: 18 })).toBe('corroborate')
    expect(ratingScreen({ totalScore: 3.9, reviewsCount: 1337 })).toBe('failed')
    expect(ratingScreen({ totalScore: 3.5, reviewsCount: 12 })).toBe('failed')
    expect(ratingScreen({ totalScore: null, reviewsCount: null })).toBe('unrated')
    expect(ratingScreen({})).toBe('unrated')
  })
})
