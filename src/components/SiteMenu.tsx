import { useEffect, useRef, useState } from 'react'
import { countries } from '../data/catalogue'

export function SiteMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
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
    <div className="home-menu" ref={rootRef}>
      <button
        type="button"
        className="home-menu-trigger"
        aria-expanded={open}
        aria-controls="home-menu-panel"
        onClick={() => setOpen((current) => !current)}
      >
        Menu
      </button>
      <nav id="home-menu-panel" className="home-menu-panel" aria-label="Menu" hidden={!open}>
        <a href="/trip">My Trips</a>
        {countries().map((item) => (
          <a key={item.slug} href={`/${item.slug}`}>
            {`${item.name} prices`}
          </a>
        ))}
        <a className="home-menu-minor" href="/privacy">
          Privacy and cookies
        </a>
      </nav>
    </div>
  )
}
