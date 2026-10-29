import type { PriceItem } from '../../data/price-guides/types'
import { cityQuestion } from './city-question'
import {
  researchOutcome,
  type BriefClaim,
  type DraftedPlace,
  type ItemSearchPrices,
  type ReFetchedQuote,
  type ResearchOutcome,
} from './outcome'

export function cartagenaRun(input: {
  place: DraftedPlace
  quotes: ReFetchedQuote[]
  searchPrices: ItemSearchPrices[]
  currentPlace: { answer?: string; items: PriceItem[] }
  comparison: string[]
  brief?: BriefClaim[]
}): ResearchOutcome {
  const question = cityQuestion('Cartagena')
  if (
    input.place.slug !== 'cartagena' ||
    !question.includes(`How expensive is ${input.place.name} for a tourist, in local currency?`)
  ) {
    throw new Error('This run publishes Cartagena only')
  }

  return researchOutcome({
    place: input.place,
    quotes: input.quotes,
    searchPrices: input.searchPrices,
    comparison: input.comparison,
    currentAnswer: input.currentPlace.answer,
    currentItems: input.currentPlace.items,
    brief: input.brief,
  })
}
