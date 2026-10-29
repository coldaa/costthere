---
status: accepted
---

# The research pipeline publishes a pull request

The catalogue stays in git. A run searches and scrapes with Firecrawl, a researcher drafts the place, and a checker accepts a number only when it can re-fetch the quoted line from the source. A passing draft is a pull request. Convex is not the backend. The Firecrawl CLI does not need one, and this pipeline has no server record to store. A payment server can still be chosen later, when a paid trip needs a record of a payment.

## Considered options

- Convex as the agent backend, including its Firecrawl component. Rejected because publishing a place is a pull request, there is no server record of an owner, and those components only run inside a Convex deployment.
- The agent's own browsing, with no scrape API. Rejected because scraping through the agent spends the Cursor allowance.
- Apify as the scraper. Rejected because Firecrawl's scrape returns the page markdown and a source URL, which is the pair the checker re-fetches.

## Consequences

Firecrawl finds and scrapes the source. SerpAPI reads the featured snippet and the AI overview and compares each with that price. Those pages are not scraped. A price is flagged when either one states a price more than double the drafted high, or less than half the drafted low. That multiple starts at 2 and is a single value in the git-stored checker prompt, so it can change without a hunt. A smaller gap is written to the run log and the scraped source still wins. A flagged price does not stop the pull request. A price that is merged is verified, whether the checker or a person accepted it. A failing answer, a brief claim with no quoted line, and a band shape the catalogue validator rejects are left out of the file and flagged in the description. The pull request description and the run log list each item's range, the source, and the quoted line. The quoted line is not stored on the place. The workflow stays on the Cursor subscription: no separate orchestrator, and no separate model API.
