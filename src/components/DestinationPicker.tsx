import { useEffect, useId, useRef, useState } from 'react'
type PlaceOption = {
  id: string
  name: string
}

type DestinationPickerProps = {
  destinations: PlaceOption[]
  value: string | null
  onChange: (id: string) => void
  hrefFor?: (id: string) => string
  label?: string
  flag?: 'colombia' | 'japan' | 'peru'
}

export function DestinationPicker({
  destinations,
  value,
  onChange,
  hrefFor,
  label = 'Price guide',
  flag,
}: DestinationPickerProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const labelId = useId()
  const valueId = useId()
  const listId = useId()
  const selected = value ? destinations.find((stop) => stop.id === value) : undefined

  useEffect(() => {
    if (!open) return

    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="destination-picker" ref={rootRef}>
      <button
        type="button"
        className={flag ? 'destination-trigger destination-trigger-place' : 'destination-trigger'}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        {flag ? <span className={`destination-flag destination-flag-${flag}`} aria-hidden="true" /> : null}
        <span className="destination-copy">
          <span id={labelId} className="field-label">
            {label}
          </span>
          <span id={valueId} className="destination-value">
            {selected?.name ?? 'Choose a guide'}
          </span>
        </span>
      </button>
      {open ? (
        <ul className="destination-menu" id={listId} role="listbox" aria-labelledby={labelId}>
          {destinations.map((stop) => {
            const itemProps = {
              role: 'option' as const,
              'aria-selected': stop.id === value,
              onClick: () => {
                onChange(stop.id)
                setOpen(false)
              },
            }
            const href = hrefFor?.(stop.id)

            return (
              <li key={stop.id}>
                {href ? (
                  <a href={href} {...itemProps}>
                    {stop.name}
                  </a>
                ) : (
                  <button type="button" {...itemProps}>
                    {stop.name}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
