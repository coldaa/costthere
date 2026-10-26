export type Country = 'colombia' | 'peru'

export type DestinationId =
  | 'bogota'
  | 'palomino'
  | 'cartagena'
  | 'salento'
  | 'medellin'
  | 'cusco'
  | 'salkantay'
  | 'arequipa'
  | 'colca'
  | 'huacachina'
  | 'lima'

export type ItineraryStop = {
  id: DestinationId
  name: string
  country: Country
  start: string
  end: string
}

const PERU_START = '2026-10-05'

export const ITINERARY: ItineraryStop[] = [
  { id: 'bogota', name: 'Bogotá', country: 'colombia', start: '2026-09-19', end: '2026-09-21' },
  { id: 'palomino', name: 'Palomino', country: 'colombia', start: '2026-09-21', end: '2026-09-26' },
  { id: 'cartagena', name: 'Cartagena', country: 'colombia', start: '2026-09-26', end: '2026-09-27' },
  { id: 'salento', name: 'Salento', country: 'colombia', start: '2026-09-27', end: '2026-10-02' },
  { id: 'medellin', name: 'Medellín', country: 'colombia', start: '2026-10-02', end: '2026-10-04' },
  { id: 'cusco', name: 'Cusco', country: 'peru', start: '2026-10-05', end: '2026-10-08' },
  { id: 'salkantay', name: 'Salkantay Trek', country: 'peru', start: '2026-10-08', end: '2026-10-12' },
  { id: 'cusco', name: 'Cusco', country: 'peru', start: '2026-10-12', end: '2026-10-13' },
  { id: 'arequipa', name: 'Arequipa', country: 'peru', start: '2026-10-13', end: '2026-10-15' },
  { id: 'colca', name: 'Colca Canyon', country: 'peru', start: '2026-10-15', end: '2026-10-18' },
  { id: 'huacachina', name: 'Huacachina', country: 'peru', start: '2026-10-19', end: '2026-10-21' },
  { id: 'lima', name: 'Lima', country: 'peru', start: '2026-10-21', end: '2026-10-23' },
]

export function countryForDate(date: string): Country {
  return date < PERU_START ? 'colombia' : 'peru'
}

export function destinationForDate(date: string): ItineraryStop {
  const covering = ITINERARY.filter((stop) => stop.start <= date && date <= stop.end)

  if (covering.length > 0) {
    return covering.reduce((latest, stop) => (stop.start >= latest.start ? stop : latest))
  }

  return date < ITINERARY[0].start ? ITINERARY[0] : ITINERARY[ITINERARY.length - 1]
}

export function destinationsForCountry(country: Country): ItineraryStop[] {
  const seen = new Set<DestinationId>()
  const unique: ItineraryStop[] = []

  for (const stop of ITINERARY) {
    if (stop.country !== country || seen.has(stop.id)) continue
    seen.add(stop.id)
    unique.push(stop)
  }

  return unique
}

export function todayInTripTz(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function countryPath(country: Country): `/${Country}` {
  return `/${country}`
}
