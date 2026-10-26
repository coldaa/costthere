import { useEffect, useState } from 'react'
import { gbpToLocal, localToGbp, parseAmount, type LocalCurrency } from '../features/converter/conversion'

type ConverterProps = {
  rate: number | null
  currency: LocalCurrency
}

function idleAmount(value: number, currency: 'GBP' | LocalCurrency): string {
  if (currency === 'COP') {
    return new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(value)
  }

  return new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function Converter({ rate, currency }: ConverterProps) {
  const [gbp, setGbp] = useState('10')
  const [local, setLocal] = useState('')
  const [source, setSource] = useState<'gbp' | 'local'>('gbp')
  const localLabel = currency === 'COP' ? 'Colombian pesos (COP)' : 'Peruvian soles (PEN)'

  useEffect(() => {
    if (rate == null) return

    if (source === 'gbp') {
      const amount = parseAmount(gbp)
      setLocal(amount == null ? '' : idleAmount(gbpToLocal(amount, rate, currency), currency))
      return
    }

    const amount = parseAmount(local)
    setGbp(amount == null ? '' : idleAmount(localToGbp(amount, rate), 'GBP'))
  }, [rate, currency, gbp, local, source])

  return (
    <section className="converter" aria-label="Currency converter">
      <label className="field field-amount">
        <span className="field-label">{localLabel}</span>
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={local}
          onChange={(event) => {
            setSource('local')
            setLocal(event.target.value)
          }}
          aria-label={localLabel}
        />
      </label>

      <label className="field field-amount field-gbp">
        <span className="field-label">Pound sterling (GBP)</span>
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={gbp}
          onChange={(event) => {
            setSource('gbp')
            setGbp(event.target.value)
          }}
          aria-label="Pound sterling (GBP)"
        />
      </label>
    </section>
  )
}
