# CI/CD notes

How code gets from a branch to costthere.com, and the words for each part.

## The pipeline today

1. You open a pull request. GitHub Actions runs `.github/workflows/test.yml`: four jobs (`unit`, `lint`, `typecheck`, `e2e`) in parallel.
2. You merge to `main`. The same workflow runs again on the merged code.
3. Railway sees the new commit on `main`. With "Wait for CI" on, it waits for those checks. If they pass it runs `npm run build` (from `railway.json`) and starts `node scripts/serve.mjs`. If they fail, it skips the deploy and the previous version stays live.

Nothing stops a red PR being merged: the repo is private on GitHub's free plan, so branch protection is not available. "Wait for CI" stops a red `main` reaching the site, but `main` itself can still be broken.

## Glossary

**CI (continuous integration).** Every change is checked automatically before and after it joins the shared code. Here: `test.yml` running on every PR and every push to `main`.

**CD (continuous delivery/deployment).** Every change that lands on `main` goes out to users without a manual release step. Here: Railway deploying `main`, configured by `railway.json`.

**Workflow.** A YAML file in `.github/workflows/` that says when to run and what to run. Here: `test.yml`, triggered by `pull_request` and `push` to `main`.

**Job.** A named group of steps inside a workflow, which runs on its own machine. Jobs run in parallel unless one says it `needs` another. Here: `unit`, `lint`, `typecheck` and `e2e`.

**Step.** One command or reusable action inside a job, run in order. If a step fails, the rest of the job stops. Here: `actions/checkout`, `actions/setup-node`, `npm ci`, then the test command.

**Runner.** The throwaway machine GitHub starts to run a job, then deletes. Here: `runs-on: ubuntu-latest`. The `e2e` job also runs inside Microsoft's Playwright container image, so the browsers are already installed.

**Check.** The pass/fail result each job reports against a commit. It is the green tick or red cross on a PR and next to a commit on GitHub. Here: one check per job, such as `test / unit`.

**Status gate.** A rule that refuses to let something proceed until named checks are green. Here: Railway's "Wait for CI" gates the deploy. GitHub branch protection would gate the merge, but the free plan does not offer it on private repos.

**Preview deployment.** A temporary copy of the site built from a PR's branch, at its own URL, so you can click through a change before merging. Not set up here. Railway offers it as "PR environments" in the project settings (nothing in `railway.json` turns it on).

**Rollback.** Putting the previous working version back after a bad deploy. Here, two ways: in Railway, redeploy an earlier deployment from the service's Deployments list (fast, but `main` still holds the bad code); or `git revert` the bad commit and merge it, which fixes `main` and redeploys through the normal pipeline.

## Things worth knowing

- **The full build already runs in CI.** Playwright's `webServer` in `playwright.config.ts` runs `npm run build` before the e2e tests. It needs no secrets: without `TP_API`, `scripts/fetch-offer-links.mjs` prints a warning and skips the eSIM offer links. Node does not read `.env` on its own, so the local `.env` file plays no part.
- **The build fetches the day's dollar rate.** `scripts/render-guides.mjs` asks the converter's rate API for the day's rate and prints the country hubs' dollar figures and the site rank at it. Without the network it warns and builds on `src/features/rates/fallback-rates.ts`, so a build never fails for want of a rate. Tests render with the fallback rates, so their figures do not move.
- **Lint warnings do not fail the check.** `oxlint` exits 0 with warnings and only fails on errors. Two warnings exist today, in `src/hooks/useRates.ts` and `src/place-converter.tsx`.
- **`typecheck` duplicates part of `e2e`.** `npm run build` also runs `tsc -b`. The separate job is there for speed and a clear message, not extra coverage.
- **A weekly snapshot commits straight to `main`.** `.github/workflows/search-console.yml` adds a Search Console snapshot under `research/search-console/` every Monday. A push made with the workflow's own token does not start `test.yml`, so that commit carries no checks, and Railway redeploys the same code.
