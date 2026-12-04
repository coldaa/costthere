// Klook activities and tours on a place page, through a Travelpayouts widget.
// The widget script sets Klook cookies and sends a Travelpayouts beacon, so the
// page loads nothing from either until the visitor taps the card. The card
// says so before the tap, which makes the tap the visitor's consent.
import { escapeHtml } from './guide-html.mjs'

const WIDGET_URL = /^https:\/\/tpwidg\.com\/content\?(?=.*\bcity_id=\d+)/
const DEFAULT_TEASER = 'Day trips, tours and classes, with prices and reviews'

export function toursErrors(place, label) {
  const tours = place.tours
  if (tours == null) return []
  const errors = []
  if (!WIDGET_URL.test(tours.widget ?? '')) {
    errors.push(`${label} has a tours widget that is not a tpwidg.com link with a city`)
  }
  if (tours.teaser != null && !tours.teaser.trim()) errors.push(`${label} has an empty tours teaser`)
  return errors
}

export function renderTours(place) {
  const tours = place.tours
  if (!tours) return ''
  const name = escapeHtml(place.name)
  return `      <section class="place-tours" aria-labelledby="place-tours-heading">
        <h2 id="place-tours-heading">Things to do in ${name}</h2>
        <div class="tours-slot" data-widget="${escapeHtml(tours.widget)}">
          <button type="button" class="tours-ticket" aria-labelledby="tours-cta" aria-describedby="tours-teaser tours-consent">
            <span class="tours-ticket-top">
              <span class="tours-mark" aria-hidden="true">🎟️</span>
              <span class="tours-ticket-text">
                <span class="tours-kicker">Partner listings</span>
                <span class="tours-teaser" id="tours-teaser">${escapeHtml(tours.teaser ?? DEFAULT_TEASER)}</span>
              </span>
            </span>
            <span class="tours-ticket-stub">
              <span class="tours-cta" id="tours-cta">Show activities and tours in ${name}</span>
              <span class="tours-consent" id="tours-consent">Shows Klook’s prices and reviews here. Klook may set cookies.</span>
            </span>
          </button>
          <p class="guide-note tours-privacy"><a href="/privacy">What Klook’s cookies do</a></p>
        </div>
      </section>
${toursScript()}
`
}

// On tap the ticket gives way to the widget. The Travelpayouts script puts
// Klook's iframe next to itself, so it goes inside the frame. If no iframe
// arrives, an ad blocker or the connection stopped it, and the frame says so.
function toursScript() {
  return `<script>
(function () {
  var slot = document.querySelector('.tours-slot')
  var ticket = slot && slot.querySelector('.tours-ticket')
  var src = slot && slot.getAttribute('data-widget')
  if (!ticket || !src) return
  // Klook prices in the saved home currency where it can. It has no euros, so those stay in dollars.
  var home = null
  try { home = localStorage.getItem('trip-money-home-currency') } catch (e) {}
  if (home === 'GBP' || home === 'AUD' || home === 'CAD') src = src.replace(/([?&]currency=)[A-Z]{3}/, '$1' + home)
  ticket.addEventListener('click', function () {
    var frame = document.createElement('div')
    frame.className = 'tours-frame'
    frame.setAttribute('tabindex', '-1')
    frame.setAttribute('aria-busy', 'true')
    frame.setAttribute('role', 'region')
    frame.setAttribute('aria-label', 'Activities and tours from Klook')
    var status = document.createElement('p')
    status.className = 'tours-status'
    status.setAttribute('role', 'status')
    status.textContent = 'Loading activities and tours from Klook…'
    var note = document.createElement('p')
    note.className = 'guide-note tours-note'
    note.textContent = 'Listings and prices from Klook, a booking partner.'
    var script = document.createElement('script')
    var settled = false
    function fail() {
      if (settled) return
      settled = true
      frame.removeAttribute('aria-busy')
      status.textContent = 'Klook’s listings did not load. An ad blocker or a weak connection can stop them.'
    }
    var watch = new MutationObserver(function () {
      if (!frame.querySelector('iframe')) return
      settled = true
      watch.disconnect()
      frame.removeAttribute('aria-busy')
      status.remove()
    })
    watch.observe(frame, { childList: true, subtree: true })
    setTimeout(fail, 15000)
    script.async = true
    script.charset = 'utf-8'
    script.onerror = fail
    script.src = src
    frame.appendChild(status)
    frame.appendChild(script)
    slot.replaceChild(frame, ticket)
    slot.appendChild(note)
    frame.focus()
  })
})()
</script>`
}
