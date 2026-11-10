import { useLayoutEffect } from 'react'

/** Titles the page and keeps it out of search results while it is open. Trip pages are not indexed. */
export function useNoIndex(title: string) {
  useLayoutEffect(() => {
    const previous = document.title
    document.title = title
    let meta = document.querySelector('meta[name="robots"]')
    const created = !meta
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      document.head.prepend(meta)
    }
    const previousContent = meta.getAttribute('content')
    meta.setAttribute('content', 'noindex')
    return () => {
      document.title = previous
      if (created) meta?.remove()
      else if (previousContent) meta?.setAttribute('content', previousContent)
    }
  }, [title])
}
