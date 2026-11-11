// A deepening run drafts only what it adds. These helpers fold that draft into
// the place already in the catalogue, and check each drafted fact the same way
// a price is checked: its quoted line must re-fetch exactly from its source.

export const FACT_TOPICS = {
  cash: 'Cash, cards and ATMs in {place}',
  passes: 'Lift passes in {place}: online, window and age discounts',
  transfer: 'Getting to {place}',
  fees: 'Entry fees and tickets in {place}',
}

export function factHeading(topic, placeName) {
  return FACT_TOPICS[topic].replace('{place}', placeName)
}

function numbersIn(text) {
  return [...String(text).matchAll(/\d[\d,.]*\d|\d/g)].map((match) => match[0].replace(/[,.]$/, '').replaceAll(',', ''))
}

// A fact is kept only when its quote re-fetched and every number in its
// sentence also appears in the quote, so the sentence cannot add a figure.
export function checkFact(fact, markdown, checkedOn) {
  const problems = []
  if (!FACT_TOPICS[fact.topic]) problems.push(`unknown topic ${fact.topic}`)
  if (!fact.quotedLine?.trim()) problems.push('no quoted line')
  else if (!(markdown ?? '').includes(fact.quotedLine)) problems.push('the quoted line was not re-fetched')
  const quoted = numbersIn(fact.quotedLine ?? '').map((value) => value.replaceAll('.', ''))
  const extra = numbersIn(fact.text).filter((value) => !quoted.includes(value.replaceAll('.', '')))
  if (extra.length > 0) problems.push(`the sentence states ${extra.join(', ')}, which the quoted line does not`)
  if (problems.length > 0) return { accepted: false, problems }
  return {
    accepted: true,
    fact: {
      topic: fact.topic,
      text: fact.text.trim(),
      source: { title: fact.sourceTitle, url: fact.sourceUrl },
      checked: checkedOn,
    },
  }
}

export function factLog(fact, result) {
  const lines = [`Fact (${fact.topic}): ${fact.text}`, `Source: ${fact.sourceTitle}`, fact.sourceUrl, `Quoted line: ${fact.quotedLine}`]
  if (!result.accepted) lines.push(`Flagged fact, not written: ${result.problems.join('; ')}.`)
  return lines.join('\n')
}

function bySourceUrl(sources) {
  const seen = new Map()
  for (const source of sources) if (source?.url && !seen.has(source.url)) seen.set(source.url, source)
  return [...seen.values()]
}

// The checked draft wins for every item and fact it carries. Everything else
// on the current place (items, copy, expense, groups) is kept as it was.
export function mergePlace(current, checked) {
  if (!current) return checked
  const drafted = new Map(checked.items.map((item) => [item.id, item]))
  const kept = current.items.map((item) => drafted.get(item.id) ?? item)
  const added = checked.items.filter((item) => !current.items.some((existing) => existing.id === item.id))
  const facts = [...(current.facts ?? [])]
  for (const fact of checked.facts ?? []) {
    const index = facts.findIndex((existing) => existing.topic === fact.topic && existing.text === fact.text)
    if (index >= 0) facts[index] = fact
    else facts.push(fact)
  }
  const merged = {
    ...current,
    ...checked,
    // A deepening run checks only what it adds, so the page's own review month stands.
    reviewDate: current.reviewDate ?? checked.reviewDate,
    items: [...kept, ...added],
    sources: bySourceUrl([...(current.sources ?? []), ...(checked.sources ?? [])]),
    answer: checked.answer ?? current.answer,
    brief: checked.brief ?? current.brief,
    groups: checked.groups ?? current.groups,
  }
  if (facts.length > 0) merged.facts = facts
  for (const key of ['answer', 'brief', 'groups', 'expense']) if (merged[key] == null) delete merged[key]
  return merged
}
