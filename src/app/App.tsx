import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { CountryPage } from '../routes/CountryPage'

function HomeLink() {
  return (
    <main className="app-shell">
      <p>
        <a href="/">CostThere</a>
      </p>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/colombia" element={<CountryPage country="colombia" />} />
        <Route path="/peru" element={<CountryPage country="peru" />} />
        <Route path="*" element={<HomeLink />} />
      </Routes>
    </BrowserRouter>
  )
}
