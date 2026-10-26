import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { CountryPage } from '../routes/CountryPage'
import { HomeRedirect } from '../routes/HomeRedirect'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/colombia" element={<CountryPage country="colombia" />} />
        <Route path="/peru" element={<CountryPage country="peru" />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
