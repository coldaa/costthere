import { useState } from 'react'
import {
  homeToLocal,
  localToHome,
  parseAmount,
  type LocalCurrency,
} from '../features/converter/conversion'
import {
  HOME_CURRENCIES,
  HOME_CURRENCY_LABELS,
  isHomeCurrency,
  readHomeCurrency,
  writeHomeCurrency,
  type HomeCurrency,
} from '../features/converter/home-currency'
import type { RateSnapshot } from '../features/rates/fallback-rates'

type ConverterProps = {
  rates: RateSnapshot | null
  currency: LocalCurrency
}

function idleAmount(value: number, decimals: number): string {
  return new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function Converter({ rates, currency }: ConverterProps) {
  const [homeCurrency, setHomeCurrency] = useState<HomeCurrency>(() =>
    readHomeCurrency(window.localStorage, navigator.language),
  )
  const [home, setHome] = useState('10')
  const [local, setLocal] = useState('')
  const [source, setSource] = useState<'home' | 'local'>('home')
  const localLabel = currency === 'COP' ? 'Colombian pesos (COP)' : 'Peruvian soles (PEN)'
  const homeLabel = HOME_CURRENCY_LABELS[homeCurrency]

  function localFromHome(amountText: string, homeCode: HomeCurrency): string {
    if (rates == null) return ''
    const amount = parseAmount(amountText)
    if (amount == null) return ''
    return idleAmount(homeToLocal(amount, homeCode, rates, currency), currency === 'COP' ? 0 : 2)
  }

  function homeFromLocal(amountText: string, homeCode: HomeCurrency): string {
    if (rates == null) return ''
    const amount = parseAmount(amountText)
    if (amount == null) return ''
    return idleAmount(localToHome(amount, currency, rates, homeCode), 2)
  }

  function changeHomeCurrency(next: string) {
    if (!isHomeCurrency(next)) return
    writeHomeCurrency(window.localStorage, next)
    if (source === 'home') {
      setLocal(localFromHome(home, homeCurrency))
      setSource('local')
    }
    setHomeCurrency(next)
  }

  const localValue = source === 'home' ? localFromHome(home, homeCurrency) : local
  const homeValue = source === 'local' ? homeFromLocal(local, homeCurrency) : home

  return (
    <section className="converter" aria-label="Currency converter">
      <label className="field field-amount">
        <span className="field-label">{localLabel}</span>
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={localValue}
          onChange={(event) => {
            setSource('local')
            setLocal(event.target.value)
          }}
          aria-label={localLabel}
        />
      </label>

      <div className="field field-amount field-home">
        <div className="home-currency-control">
          <span className="home-currency-sizer" aria-hidden="true">
            {homeLabel}
          </span>
          <select
            className="home-currency"
            aria-label="Home currency"
            value={homeCurrency}
            onChange={(event) => changeHomeCurrency(event.target.value)}
          >
            {HOME_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {HOME_CURRENCY_LABELS[code]}
              </option>
            ))}
          </select>
          <span className="home-currency-chevron" aria-hidden="true" />
        </div>
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={homeValue}
          onChange={(event) => {
            setSource('home')
            setHome(event.target.value)
          }}
          aria-label={homeLabel}
        />
      </div>
    </section>
  )
}
