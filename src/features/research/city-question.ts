import template from '../../../research/city-question.md?raw'

export function cityQuestion(placeName: string): string {
  return template.replaceAll('{{place}}', placeName)
}
