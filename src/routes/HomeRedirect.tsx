import { Navigate } from 'react-router-dom'
import { countryForDate, countryPath, todayInTripTz } from '../features/trip/itinerary'

export function HomeRedirect() {
  return <Navigate to={countryPath(countryForDate(todayInTripTz()))} replace />
}
