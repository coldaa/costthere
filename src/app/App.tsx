import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Wordmark } from '../components/Wordmark'
import { CountryPage } from '../routes/CountryPage'
import { TripPage } from '../routes/TripPage'

function HomeLink() {
  return (
    <main className="app-shell">
      <header className="masthead">
        <Wordmark as="h1" />
      </header>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/colombia" element={<CountryPage country="colombia" />} />
        <Route path="/peru" element={<CountryPage country="peru" />} />
        <Route path="/trip" element={<TripPage />} />
        <Route path="*" element={<HomeLink />} />
      </Routes>
    </BrowserRouter>
  )
}
