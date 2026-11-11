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

export function placeRun(input: {
  place: DraftedPlace
  quotes: ReFetchedQuote[]
  searchPrices: ItemSearchPrices[]
  currentPlace: { answer?: string; items: PriceItem[] }
  comparison: string[]
  brief?: BriefClaim[]
  checkedOn?: string
  searchChecked?: boolean
}): ResearchOutcome {
  const name = input.place.name.trim()
  if (!name) throw new Error('The draft needs a place name')
  const question = cityQuestion(name)
  if (!question.includes(`How expensive is ${name} for a tourist, in local currency?`)) {
    throw new Error(`The city question did not name ${name}`)
  }

  return researchOutcome({
    place: input.place,
    quotes: input.quotes,
    searchPrices: input.searchPrices,
    comparison: input.comparison,
    currentAnswer: input.currentPlace.answer,
    currentItems: input.currentPlace.items,
    brief: input.brief,
    checkedOn: input.checkedOn,
    searchChecked: input.searchChecked,
  })
}
