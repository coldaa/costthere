// Runs before the build. With TP_API set (Railway), it asks Travelpayouts for
// every eSIM offer link the catalogue does not commit, and writes them where
// loadCatalogue and the app read them. Without a token, or if the API fails,
// those pages show no offer and the build carries on.
import fs from 'node:fs'
import path from 'node:path'
import { GENERATED_OFFER_LINKS, loadCatalogue, repoRoot } from './render-guides.mjs'
import { createOfferLinks, offerLinkRequests } from './offer-links.mjs'

const token = process.env.TP_API
const requests = offerLinkRequests(loadCatalogue(repoRoot, { generatedLinks: false }))

if (!token) {
  console.warn(`TP_API is not set: ${requests.length} eSIM offer links not generated.`)
} else if (requests.length > 0) {
  const { links, failed } = await createOfferLinks(requests, { token, fetch })
  const file = path.join(repoRoot, GENERATED_OFFER_LINKS)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(links, null, 2)}\n`)
  console.log(`Generated ${requests.length - failed.length} of ${requests.length} eSIM offer links.`)
  if (failed.length > 0) console.warn(`No eSIM offer link for: ${failed.join(', ')}`)
}
