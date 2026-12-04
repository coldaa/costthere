# Search Console data

Every Monday the `search-console` workflow pulls Search Console for costthere.com with a read-only service account and commits two files to `research/search-console/`:

- `<end date>.md`: the digest. Totals against the previous 28 days, which sitemap URLs Google has indexed, impressions per page, and every query with its page and position.
- `<end date>.json`: every row the API returned. 28 days of query by page, page, country and device; 90 days of daily totals; sitemap status; a URL Inspection result per sitemap URL.

Read the newest digest before choosing what to research or write next. It stands in for search volume, as `scripts/demand-input.mjs` notes.

## One-time setup

About ten minutes, all in a browser.

1. **Create the key.** In [Google Cloud console](https://console.cloud.google.com/), pick or create a project. Under APIs and services, enable **Google Search Console API**. Under IAM and admin, Service accounts, create a service account with no roles. On its Keys tab, add a key of type JSON. The JSON file downloads.
2. **Let it read the property.** In Search Console for costthere.com, Settings, Users and permissions, add the service account's `client_email` with **Restricted** permission. If the digest shows URL Inspection errors with status 403, raise it to Full.
3. **Give it to GitHub.** In the repository's Settings, Secrets and variables, Actions, add a repository secret named `GSC_SERVICE_ACCOUNT` whose value is the whole JSON file.
4. **Run it once.** Actions, search-console, Run workflow. A commit called "Search Console snapshot to …" lands on `main`.

The workflow finds the property on its own when the key can read exactly one. Otherwise set an Actions variable `GSC_SITE`, for example `sc-domain:costthere.com`.

The key file is a password: keep it out of the repository and out of chats. Delete the downloaded copy once the secret is saved.

## Running it by hand

```bash
GSC_SERVICE_ACCOUNT="$(cat key.json)" node scripts/search-console.mjs
```

`GOOGLE_APPLICATION_CREDENTIALS=key.json` also works, as does a `GSC_SERVICE_ACCOUNT=` line in `.env`. Add `--no-inspect` to skip URL Inspection, or `--site <property>` to pick the property.

## Limits

- The window ends yesterday. Google revises the last two days or so.
- Query rows leave out anonymised queries, so query clicks can sum to less than page clicks.
- URL Inspection allows 2,000 calls a day per property. The sitemap has 28 URLs.
- A commit to `main` redeploys the site on Railway. That is harmless, and it refreshes the offer links.
