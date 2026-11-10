export type OfferLinks = {
  places: Record<string, string>
  countries: Record<string, { countryLink?: string; tripLink?: string }>
}

export type OfferLinkRequest = { key: string; subId: string; url: string }

type LinkCatalogue = {
  countries: Array<{ slug: string; offer?: Record<string, unknown> }>
  places: Array<{ slug: string; countrySlug: string; offerLink?: string }>
}

export function offerLinkRequests(catalogue: LinkCatalogue): OfferLinkRequest[]

export function createOfferLinks(
  requests: OfferLinkRequest[],
  options: { token: string; fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> },
): Promise<{ links: OfferLinks; failed: string[] }>

export function applyOfferLinks<T extends LinkCatalogue>(catalogue: T, links: OfferLinks | null | undefined): T
