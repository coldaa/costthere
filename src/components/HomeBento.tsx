import { BookOpen, Link2, Scale, Wallet, WifiOff } from 'lucide-react'

import { BentoCard, BentoGrid } from '@/components/ui/bento-grid'
import { homeCurrencyName, readHomeCurrency } from '../features/converter/home-currency'

const SKELETON_ROWS = [
  ['Coffee', '44%'],
  ['Casual lunch', '50%'],
  ['Local beer', '36%'],
  ['Short taxi', '54%'],
  ['Typical dinner', '40%'],
] as const

export function GuideSkeleton() {
  return (
    <div className="guide-skeleton" aria-hidden="true">
      <div className="guide-skeleton-shot">
        <div className="converter">
          <div className="field-amount">
            <span className="skel skel-label" />
            <span className="skel skel-figure" />
          </div>
          <div className="field-amount field-home">
            <span className="skel skel-label skel-short" />
            <span className="skel skel-figure skel-mid" />
          </div>
        </div>
        <ol className="guide-list">
          {SKELETON_ROWS.map(([label, price]) => (
            <li key={label}>
              <div className="guide-row">
                <span>{label}</span>
                <span className="skel skel-price" style={{ width: price }} />
              </div>
              <p className="skel skel-context" />
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

export function HomeBento() {
  const currencyWord = homeCurrencyName(readHomeCurrency(localStorage, navigator.language || 'en-US'))

  const features = [
    {
      Icon: Wallet,
      name: 'Bring the right amount',
      description:
        "Each city guide gives a range for the things you actually buy, so you can draw roughly the right amount of cash. Add your dates and the cities you're visiting, and CostThere opens on the city you're in today.",
      href: '/colombia',
      cta: 'See Colombia',
      background: <GuideSkeleton />,
    },
    {
      Icon: Scale,
      name: 'Know a fair price when you hear one',
      description:
        'A taxi driver in Cusco says S/40. Is that the airport rate, or the rate for you? The guide says a hop across town is usually S/10 to 15. You can judge the quote in soles, standing on the kerb.',
      href: '/peru/cusco',
      cta: 'Cusco guide',
    },
    {
      Icon: WifiOff,
      name: 'Works offline',
      description: (
        <>
          The last fetched rate stays on the phone. Convert into <span data-home-currency>{currencyWord}</span> when you
          do want <span data-home-currency>{currencyWord}</span>, even with no signal.
        </>
      ),
      href: '/colombia',
      cta: 'Open the converter',
    },
    {
      Icon: Link2,
      name: 'Send one link',
      description: 'Send one link and everyone on the trip sees the same cities.',
      href: '/trip',
      cta: 'Start a trip',
    },
    {
      Icon: BookOpen,
      name: 'Where the numbers come from',
      description:
        'Every range lists its sources and the month we checked them. Prices move, so we keep going back to the sources and verifying the figures.',
      href: '/peru',
      cta: 'See Peru',
    },
  ]

  return (
    <BentoGrid>
      {features.map((feature) => (
        <BentoCard key={feature.name} {...feature} />
      ))}
    </BentoGrid>
  )
}
