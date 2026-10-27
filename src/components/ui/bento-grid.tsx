import type { ComponentType, ReactNode } from 'react'
import { ArrowRightIcon } from '@radix-ui/react-icons'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const BentoGrid = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => {
  return (
    <div className={cn('home-bento-grid', className)}>
      {children}
    </div>
  )
}

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href,
  cta,
}: {
  name: string
  className?: string
  background?: ReactNode
  Icon: ComponentType<{ className?: string }>
  description: ReactNode
  href: string
  cta: string
}) => (
  <div
    key={name}
    className={cn(
      'group relative flex flex-col justify-between overflow-hidden rounded-xl',
      'bg-[var(--surface-container-low)] [box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]',
      className,
    )}
  >
    <div>{background}</div>
    <div className="home-bento-copy pointer-events-none z-10 flex transform-gpu flex-col gap-1 p-6 pr-16 pb-14">
      <Icon className="h-12 w-12 origin-left transform-gpu text-[var(--on-surface)] transition-all duration-300 ease-in-out group-hover:scale-75" />
      <h3 className="font-[family-name:var(--display)] text-xl font-semibold text-[var(--on-surface)]">{name}</h3>
      <p className="max-w-lg text-[var(--on-surface-variant)]">{description}</p>
    </div>

    <div
      className={cn(
        'pointer-events-none absolute bottom-0 flex w-full transform-gpu flex-row items-center p-4',
      )}
    >
      <Button variant="ghost" asChild size="sm" className="pointer-events-auto no-underline">
        <a href={href}>
          {cta}
          <ArrowRightIcon className="ml-2 h-4 w-4" />
        </a>
      </Button>
    </div>
    <div className="pointer-events-none absolute inset-0 transform-gpu transition-all duration-300 group-hover:bg-black/[.03]" />
  </div>
)

export { BentoCard, BentoGrid }
