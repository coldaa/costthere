import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { Converter } from './components/Converter'
import { FreshnessBanner } from './components/FreshnessBanner'
import type { LocalCurrency } from './features/converter/conversion'
import { useRates } from './hooks/useRates'

registerSW({ immediate: true })

function PlaceConverter({ currency }: { currency: LocalCurrency }) {
  const rates = useRates()
  const rate = currency === 'COP' ? rates.snapshot?.cop ?? null : rates.snapshot?.pen ?? null

  return (
    <>
      <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      <Converter key={currency} rate={rate} currency={currency} />
      <p className="rate-caveat">Cards, ATMs and street exchanges will be worse than this.</p>
    </>
  )
}

const mount = document.getElementById('converter-root')
const currency = mount?.dataset.currency
if (mount && (currency === 'COP' || currency === 'PEN')) {
  createRoot(mount).render(
    <StrictMode>
      <PlaceConverter currency={currency} />
    </StrictMode>,
  )
}
