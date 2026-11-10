import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { countries } from '../data/catalogue'
import { Wordmark } from '../components/Wordmark'
import { CountryPage } from '../routes/CountryPage'
import { PlanTripPage } from '../routes/PlanTripPage'
import { TripPage } from '../routes/TripPage'

function NotFound() {
  return (
    <main className="app-shell not-found">
      <header className="masthead">
        <Wordmark />
      </header>
      <h1 className="place-title">This page isn't here.</h1>
      <p>CostThere doesn't have a page at this address.</p>
      <p>
        <a href="/">Back to the start</a>
      </p>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {countries().map((country) => (
          <Route key={country.slug} path={`/${country.slug}`} element={<CountryPage country={country} />} />
        ))}
        <Route path="/trip" element={<TripPage />} />
        <Route path="/trip/new" element={<PlanTripPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
