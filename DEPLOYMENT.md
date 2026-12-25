# Deployment Guide

How tekomltd.com is built and published. The site is fully static (Next.js export) and runs on Cloudflare Workers: the files in `apps/website/out/` behind one small Worker. No database and no runtime secrets.

## 1. How a change goes live

| What              | Where                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Worker            | `tekomltd`, in Tekom's Cloudflare account (`apps/website/wrangler.jsonc`)                             |
| Worker code       | `apps/website/worker/`: old addresses (301), WordPress admin (410), the `/bg` prefix (307), 404 pages |
| Deploy            | `.github/workflows/deploy.yml`: on each push to `main`, every night at 22:15 UTC, and by hand         |
| Secrets (GitHub)  | `CLOUDFLARE_API_TOKEN` (a token with "Edit Cloudflare Workers") and `CLOUDFLARE_ACCOUNT_ID`           |
| Variable (GitHub) | `WORKERS_URL`: the `https://tekomltd.<account subdomain>.workers.dev` address, for the smoke test     |

The deploy runs, in this order: `pnpm install --frozen-lockfile`, `pnpm content:check`, `pnpm build` with `SITE_URL=https://tekomltd.com`, `wrangler deploy`, then the smoke test against `WORKERS_URL`. A content error fails the run before anything is published. A failed smoke test fails the run, and GitHub emails the owner.

The build (`prebuild`) copies the media from `content/`, renders the share images, cuts every photo into its widths and square crops (`public/_img/`, cached between runs), and writes the redirect table (`worker/redirects.json`).

There are no deploy previews. CI builds every pull request and runs the full e2e suite through the Worker (`wrangler dev`). After the merge, the live site has the change in about 3 minutes.

The nightly run keeps the ages and years on the site right: they count from the day of the build, so they roll over on 1 January without a merge. GitHub turns off the schedule of a public repository after 60 days with no commit, and emails the owner. Then turn it on again: GitHub → Actions → Deploy → Enable workflow.

### Deploy again by hand

GitHub → Actions → Deploy → Run workflow (branch `main`). Or: `gh workflow run deploy.yml`, then `gh run watch`.

### Roll back

Cloudflare → Workers & Pages → `tekomltd` → Deployments → pick the last good version → Rollback. Then revert the bad commit on `main`, or the next nightly run deploys it again.

## 2. Smoke test

Against any running copy of the site:

```bash
SITE_URL=https://tekomltd.example.workers.dev pnpm --filter @tekom/tests test:smoke
```

It opens `/`, `/en/projects`, the first project, `/eu-programmes`, `/publications`, `/contact` and `/privacy` and expects HTTP 200, no console error, no request to another host and no serious or critical accessibility violation (axe). It also checks that one old WordPress upload address still serves its file. It asserts no content values, so it holds for whatever `content/` contains.

The full suite (`pnpm --filter @tekom/tests test:e2e`) builds the fixed fixture content in `tests/fixtures/content/` (through `CONTENT_ROOT`), never `content/`, and serves it through the Worker with `wrangler dev`. A content-only pull request cannot break it. When you change what a spec asserts, change the fixture with it.

To run the built site locally: `pnpm --filter @tekom/website build`, then `pnpm --filter @tekom/website exec wrangler dev --port 3000`.

## 3. DNS move from SuperHosting (#30)

**After Tekom approves the demo. Not done yet. Do not change DNS before that.**

tekomltd.com is now served by SuperHosting (WordPress). A Worker can only serve a domain whose DNS zone is on Cloudflare, so the nameservers move to Cloudflare. To move it:

1. Cloudflare → Add a domain → `tekomltd.com`. Cloudflare reads the current records.
2. **Before you change the nameservers, check that the Cloudflare zone holds every `MX` record (Google Workspace) and every `TXT` record (SPF, DKIM, DMARC, verification) exactly as they are at the current provider.** Add any that are missing. Mail records stay "DNS only" (grey cloud). Mail must keep working during and after the move.
3. Lower the TTL of the web records at the current provider a day before the move, so a rollback is quick.
4. At the registrar, set the nameservers to the two that Cloudflare shows.
5. Cloudflare → Workers & Pages → `tekomltd` → Settings → Domains & Routes → add the custom domains `tekomltd.com` and `www.tekomltd.com`. Then add a redirect rule: `www.tekomltd.com/*` → `https://tekomltd.com/$1`, status 301. HTTPS certificates are automatic.
6. Check `https://tekomltd.com`, `https://www.tekomltd.com` (must redirect to the apex), an old WordPress address (must redirect, see `design/wordpress-snapshot/url-map.json`), and send a test e-mail to `info@tekomltd.com`.
7. Keep the SuperHosting account for at least a week as a fallback.
8. Change step 5 of `CONTENT.md` (bg and en): editors now check tekomltd.com itself, not the demo address.

The cookie pages say that Cloudflare sets no cookies. That holds while the zone's Bot Fight Mode, challenges and rate-limiting rules stay off: these set `__cf_bm`, `cf_clearance` or `_cfuvid`. Before you turn one on, change `content/legal/cookies.*` in all three languages.

## 4. Go-live checklist

- [ ] Tekom approved the demo.
- [ ] Legal pages (`content/legal/*`: privacy, cookies, data rights, terms; bg, en, de) reviewed by a lawyer or by Tekom; `reviewed: true` set in each file.
- [ ] EU emblem replaced with the official file supplied by the programme authority.
- [ ] Placeholders confirmed or removed (`unconfirmed: true` stats and panels in `content/home.yaml`, empty `partners`, sample texts).
- [ ] English and German copy checked (no German or English fallback notes on pages that matter).
- [ ] Founding year: `founded` in `content/settings.yaml` says 1991, `content/pages/about.bg.md` says 1993. Decide and make them agree.
- [ ] Contact details (`content/settings.yaml`): phones, e-mail, address, opening hours correct.
- [ ] Smoke test passes against the production URL.
- [ ] Bot Fight Mode, challenges and rate-limiting rules are off, or the cookie pages name their cookies (section 3).
- [ ] DNS moved (section 3); apex and `www` work with HTTPS; `www` redirects to the apex; mail still works.
- [ ] Uptime Kuma monitor added for `https://tekomltd.com` (HTTP 200, keyword check on the home page).
