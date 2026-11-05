import { describe, expect, it } from 'vitest'
import { cityQuestion } from './city-question'

describe('city question', () => {
  it('asks the same question for Cartagena and Bogotá, with only the place name changed', () => {
    const cartagena = cityQuestion('Cartagena')
    const bogota = cityQuestion('Bogotá')

    expect(cartagena).toContain('Cartagena')
    expect(bogota).toContain('Bogotá')
    expect(cartagena).not.toContain('Bogotá')
    expect(cartagena).not.toContain('Bogota')
    expect(cartagena).not.toContain('{{place}}')
    expect(bogota).not.toContain('{{place}}')
    expect(cartagena.replaceAll('Cartagena', '')).not.toBe('')
    expect(cartagena.replaceAll('Cartagena', 'PLACE')).toBe(bogota.replaceAll('Bogotá', 'PLACE'))
  })

  it('asks for an answer on how expensive the place is for a tourist, in local currency', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain('How expensive is Cartagena for a tourist, in local currency?')
    expect(question).toContain('Write the answer in a few sentences.')
    expect(question).toContain('That draft will become the answer.')
    expect(question).toContain(
      'The answer must not be a list of the lows and highs that will be printed in the guide.',
    )
    expect(question).toContain(
      'The answer must not contain any number you store as a low or a high.',
    )
  })

  it('asks for a brief on tourism in the local economy, with a quoted line on each claim', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain(
      'How prevalent is tourism in the local economy of Cartagena, and how many tourists visit in a year?',
    )
    expect(question).toContain('Each claim needs a quoted line from a source.')
    expect(question).toContain('That draft will become the brief.')
  })

  it('asks for every city-basket item with a range, a source title, a source URL, and a quoted line', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain(
      'For each of these items, give a range in local currency, a source title, a source URL, and a quoted line:',
    )
    expect(question).toContain('- coffee')
    expect(question).toContain('- lunch')
    expect(question).toContain('- beer')
    expect(question).toContain('- water')
    expect(question).toContain('- a short taxi')
    expect(question).toContain('- transit')
    expect(question).toContain('- dinner')
  })

  it('puts a beer name on the local beer item, not on a new item or a list of bars', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain(
      'Name the beer on the local beer item: on the context line, or on a band\'s buys line when the item is banded.',
    )
    expect(question).toContain('The beer brand must appear in that item\'s quoted line.')
    expect(question).toContain('The beer does not become a new item or a list of bars.')
  })

  it('asks for unique band copy on food and drink when a source supports the split', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain(
      'The place page ranks on unique copy: the answer, the brief, and each band\'s buys line.',
    )
    expect(question).toContain(
      'Band coffee, lunch, beer, water, and dinner when the ground splits (neighbourhood versus tourist, shop versus bar, menú versus sit-down) and a source supports mid-range plus at least one of budget or luxury.',
    )
    expect(question).toContain('Each band needs its own low, high, and a buys line that names the kind of place.')
    expect(question).toContain('A posted fare and a single typical price stay one range.')
    expect(question).toContain('One band is not a band.')
    expect(question).toContain(
      'A buys line or context line must not invent distances, zones, or venue types that are absent from the quoted line.',
    )
  })

  it('requires an exact quoted span from a page that names the place', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain('## Quoted lines')
    expect(question).toContain(
      'the scraped page text contains that string exactly, character for character',
    )
    expect(question).toContain(
      'Do not translate, paraphrase, flatten a table, strip markdown links or bold markers, or insert or remove spaces.',
    )
    expect(question).toContain(
      'The opened page must name Cartagena in connection with the price.',
    )
    expect(question).toContain(
      'A national guide that only names the place in an introduction cannot support the item.',
    )
    expect(question).toContain(
      'Prefer official fare pages, city tourism statistics, and place-named price pages over competitor aggregators when both exist.',
    )
    expect(question).toContain(
      'If you cannot find such a span on a page you opened, do not invent a URL, a quote, or a price.',
    )
  })

  it('asks for the answer, the brief, and the seven items, and leaves the comparison to the build', () => {
    const question = cityQuestion('Cartagena')

    expect(question).toContain('Return the answer, the brief, and those seven items.')
    expect(question).toContain(
      'The build adds the comparison, the cheapest city, and the orientation. Do not draft them.',
    )

    const asked = question.split('The build adds')[0]
    expect(asked).not.toContain('comparison')
    expect(asked).not.toContain('cheapest city')
    expect(asked).not.toContain('orientation')
  })

  it('does not ask for the trek basket', () => {
    const question = cityQuestion('Cartagena')

    expect(question).not.toMatch(/\bmeal\b/)
    expect(question).not.toContain('water on a trek')
    expect(question).not.toMatch(/\bsnack\b/)
    expect(question).not.toMatch(/\btip\b/)
    expect(question).not.toMatch(/\bextra\b/)
  })
})
