Spec: GitHub issue #49, "Move tekomltd.com from Netlify to Cloudflare Workers, before the DNS cutover"
Spec approved: 2026-12-25
Test command: pnpm test && pnpm build && pnpm --filter @tekom/tests test:e2e
Plan approved: 2026-12-25 by the owner
Next: builder:build

# The site runs on Cloudflare Workers as static files behind one small Worker

## What I found

- `next.config.ts` builds the redirect list with `buildRedirects` (`src/lib/redirects.ts`). Next serves the list through `redirects()`. The fixed-path part also goes to the middleware, through `exactPageRedirects` and `env.PAGE_REDIRECTS`.
- `src/middleware.ts` has three jobs:
  - it answers 410 for the WordPress admin addresses;
  - it answers the fixed-path redirects with 301;
  - it runs the next-intl routing (`localePrefix: 'as-needed'`, so Bulgarian has no prefix). next-intl sends `/bg/x` to `/x` with 307.
- Three routes use `dynamicParams = true`: `[slug]`, `projects/[slug]` and `projects/[slug]/[unit]`. Three use `revalidate = 86400`. `[...rest]/page.tsx` returns no params; it exists only to route unknown paths to `[locale]/not-found.tsx`. A static export allows none of these.
- Square thumbnails use `/.netlify/images` when `NETLIFY=true` (`components/projects/square.ts`). Five components use `next/image`, among them the brand logos (PNG and SVG) in `Materials.tsx`. A static export needs a loader for them.
- The ages and years come from `new Date()` at build time: `components/projects/age.ts`, `fillYears` in `content/home.ts`, and `sofiaToday` in `content/progress.ts`. A nightly build keeps them right.
- `tests/e2e/website/redirects.spec.ts` tests the redirects end to end. The e2e web server runs `next start`. If it runs the Worker instead, the whole existing suite proves that nothing changed for the visitor.
- `seo.ts` reads the Netlify env names `CONTEXT`, `URL` and `DEPLOY_PRIME_URL`. `seo.spec.ts` already allows canonical URLs on a host other than the server under test.
- The content helpers read the content root from `CONTENT_ROOT` (`src/content/load.ts`), else `<repo>/content`.
- "Netlify" also occurs in the privacy and cookie pages (`content/legal/{privacy,cookies}.{bg,en,de}.md`), where Netlify is named as the host and the only data processor.

## File map

- `apps/website/worker/route.ts` (create): decides what one request gets: gone, a redirect, or an asset path. Pure, with no Workers API.
- `apps/website/worker/route.test.ts` (create): the tests of `route.ts`.
- `apps/website/worker/index.ts` (create): the Worker entry. It calls `route` and fetches from `env.ASSETS`.
- `apps/website/wrangler.jsonc` (create): `main: "worker/index.ts"`, the assets directory `out`, `run_worker_first: true`.
- `apps/website/scripts/redirects.ts` (create): writes `worker/redirects.json` from `buildRedirects` at build time.
- `apps/website/scripts/redirects.test.ts` (create): the tests of `redirects.ts`.
- `apps/website/scripts/resize-images.ts` (create): cuts the square crops and the `next/image` widths with sharp into `public/_img/`, and writes their manifest.
- `apps/website/scripts/resize-images.test.ts` (create): the tests of `resize-images.ts`.
- `apps/website/src/lib/image-ladder.ts` (create): the one width ladder, shared by the script, the loader, `square.ts` and `next.config.ts`.
- `apps/website/src/lib/image-loader.ts` (create): the `next/image` loader. It maps `(src, width)` to a file that `resize-images` wrote.
- `apps/website/src/lib/image-loader.test.ts` (create): the tests of the loader.
- `apps/website/src/lib/redirects.ts` (change): drop `exactPageRedirects` (Task 4).
- `apps/website/src/components/projects/square.ts`, `square.test.ts`, `SquareImage.tsx` (change): static crop URLs, with no `NETLIFY` switch.
- `apps/website/next.config.ts` (change): `output: 'export'`, the image loader and ladder, no `redirects()`, no `env`.
- `apps/website/src/middleware.ts` and `src/app/[locale]/[...rest]/page.tsx` (delete): the Worker does their jobs.
- `apps/website/src/app/[locale]/not-found/page.tsx` (create): the not-found view as a page, so the export writes it once per language.
- `apps/website/src/app/[locale]/[slug]/page.tsx`, `projects/page.tsx`, `projects/[slug]/page.tsx`, `projects/[slug]/[unit]/page.tsx` (change): `dynamicParams = false`, complete `generateStaticParams`, no `revalidate`.
- `apps/website/src/lib/seo.ts`, `seo.test.ts` (change): the site URL from `SITE_URL` only.
- `tests/playwright.config.ts`, `.github/workflows/ci.yml` (change): serve the build through `wrangler dev`, not `next start`.
- `tests/e2e/website/redirects.spec.ts` (change): every url-map address, the 410 addresses, the trailing slash and the 404 per language.
- `.github/workflows/deploy.yml` (create): deploy on a push to main, every night, and by hand; then run the smoke test against the live Worker.
- `netlify.toml`, `apps/website/scripts/netlify-ignore.sh` (delete); `@netlify/plugin-nextjs` (remove).
- `apps/website/scripts/no-netlify.test.ts` (create): the guard that no build file, doc or legal page names Netlify again.
- `DEPLOYMENT.md`, `CONTENT.md`, `README.md`, `.env-example`, `.mcp.json`, `.gitignore`, `.github/pull_request_template.md`, `tests/playwright.smoke.config.ts`, `content/legal/{privacy,cookies}.{bg,en,de}.md` (change): Workers instead of Netlify.

## Task 1: the Worker decides what each request gets

- **Files:** `worker/route.ts`, `worker/route.test.ts`.
- **Test first:** `route(url, table)` returns `{ kind: 'gone' } | { kind: 'redirect', to, status: 301 | 307 | 308 } | { kind: 'asset', path, notFound: Locale }`. The rules apply in this order, and the tests cover each:
  1. `/wp-admin/x`, `/wp-login.php` and `/xmlrpc.php` give `gone`. `/wp-content/x.jpg` does not.
  2. The table, with 301:
     - an exact source (`/privacy-policy`), with or without a trailing slash, redirects to `/privacy` and keeps the query string;
     - a pattern source (`/project-view/1001/:rest*`) matches `/project-view/1001/sub/page` and `/project-view/1001`;
     - a percent-encoded Cyrillic file source from url-map matches the encoded request path.
  3. A path whose last segment has a file extension (`/media/x.jpg`, `/icon.svg`, `/sitemap.xml`, `/robots.txt`) gives that asset unchanged, and so does every path under `/_next/`, `/_img/` or `/og/`.
  4. A trailing slash on any other path redirects with 308 to the path without it: `/about/` goes to `/about`, as Next does today.
  5. Locale:
     - `/bg` and `/bg/projects` redirect with 307 to `/` and `/projects`, as next-intl does today;
     - `/` gives the asset `/bg`, and `/projects` gives `/bg/projects`;
     - `/en/projects` gives `/en/projects`.
  6. `notFound` is `en` for `/en/nope` and `bg` for `/nope`.
- **Run:** `pnpm --filter @tekom/website test worker/route.test.ts`. Before: fails with "Cannot find module './route'". After: passes.
- **Do:** match sources with `path-to-regexp@6`, the syntax that Next's redirects use. Compile the table once per Worker start, not per request. Take the locale list from `@tekom/i18n`. Asset paths carry no trailing slash and no `.html`; Task 4 sets `trailingSlash: false`, so `/bg/projects` is the file `out/bg/projects.html`.
- **Done when:** `route.test.ts` passes.
- **Commit:** `feat(worker): one function decides gone, redirect or page for each request (#49)`

## Task 2: the redirect table is written at build time

- **Files:** `scripts/redirects.ts`, `scripts/redirects.test.ts`, `apps/website/package.json` (`prebuild`), `.gitignore`.
- **Test first:** the test sets `process.env.CONTENT_ROOT` to `tests/fixtures/content`. Then it imports `writeRedirects(outFile)` dynamically, so the content helpers see the variable. The written JSON must:
  - hold `/project-view/1001/:rest*` → `/projects/river-house` and `/company/about-us` → `/about`;
  - hold every key of `files` in `design/wordpress-snapshot/url-map.json`;
  - have each source once.
- **Run:** `pnpm --filter @tekom/website test scripts/redirects.test.ts`. Before: fails, no module. After: passes.
- **Do:** call `buildRedirects` with the same inputs that `next.config.ts` uses today, and write the `{ source, destination, statusCode }` list to `worker/redirects.json` (gitignored). Add the script to `prebuild`. Leave `next.config.ts` and `exactPageRedirects` as they are; Task 4 removes them.
- **Done when:** the test passes, and `pnpm build` passes and writes `worker/redirects.json`.
- **Commit:** `feat(worker): the build writes every old address and its new page for the Worker (#49)`

## Task 3: images are cut at build time

- **Files:** `src/lib/image-ladder.ts`; `scripts/resize-images.ts` and its test; `src/lib/image-loader.ts` and its test; `components/projects/square.ts`, `square.test.ts` and `SquareImage.tsx`; `apps/website/package.json`; `.gitignore`.
- **Test first:**
  - `square.test.ts`: change the assertion from `/.netlify/images?...` to `/_img/media/projects/river-house/garden-sq800-center.webp`.
  - `image-loader.test.ts`, with a manifest of `{ "/media/a.jpg": [400, 640, 800, 1000] }`:
    - `loader({ src: '/media/a.jpg', width: 640 })` gives `/_img/media/a-w640.webp`;
    - width 750 gives `-w800`, the smallest file at least as wide;
    - width 1920 gives `-w1000`, the widest file, which is the original width;
    - `/brands/x.svg` comes back unchanged, and a `.png` source gives a `.png` file.
  - `resize-images.test.ts`, on a 1000×750 fixture JPEG:
    - it writes `-sq640-center.webp` at 640×640, and `-w400`, `-w640`, `-w800` and `-w1000`;
    - it writes no width wider than the original;
    - the manifest lists exactly those widths.
- **Run:** `pnpm --filter @tekom/website test square image-loader resize-images`. Before: three failures. After: passes.
- **Do:**
  - The ladder is `[400, 640, 800, 1200, 1600]`. `next.config.ts` sets `images.deviceSizes` to it and `imageSizes` to `[64, 128, 256]`; the script cuts both lists.
  - For each source, the script cuts every ladder width below its own width, plus the source width itself. The manifest it writes, `src/generated/image-widths.json` (gitignored), lists those widths.
  - JPEG becomes WebP at quality 80. PNG stays PNG. SVG is never touched, so a logo looks as it does today.
  - The square crop takes the image's `focus` position.
  - The script skips a file whose output is newer than its source, so a nightly build only cuts new photos.
  - Add the script to `prebuild` and `predev`. Remove `CDN` and `NETLIFY` from `SquareImage.tsx`.
- **Done when:** the three tests pass, and `thumbnails.spec.ts` passes in chromium, firefox and webkit.
- **Commit:** `feat(images): the build cuts every thumbnail and width, with no image CDN (#49)`

## Task 4: the site builds as static files and the e2e suite runs through the Worker

- **Files:**
  - `next.config.ts`, `src/lib/redirects.ts` and `redirects.test.ts`;
  - `src/middleware.ts` and `src/app/[locale]/[...rest]/page.tsx` (delete);
  - `src/app/[locale]/not-found/page.tsx` and the four pages in the file map;
  - `worker/index.ts`, `wrangler.jsonc`;
  - `tests/playwright.config.ts`, `.github/workflows/ci.yml`, `tests/e2e/website/redirects.spec.ts`;
  - `apps/website/package.json` (`wrangler` and `path-to-regexp` as dependencies).
- **Test first:** change `playwright.config.ts` so that `webServer` runs `pnpm --filter @tekom/website build && pnpm --filter @tekom/website exec wrangler dev --port 3000`. Add these request-only tests to `redirects.spec.ts`, with no browser:
  - each `url-map.json` file address answers 301 to its target, in a loop;
  - `/wp-admin/` and `/xmlrpc.php` answer 410;
  - `/en/nope` answers 404 with the English not-found heading, and `/nope` answers 404 with the Bulgarian heading;
  - `/bg/projects` answers 307 to `/projects`.

  The existing case "a trailing-slash WordPress URL ends on the new page" stays as it is.
- **Run:** `pnpm --filter @tekom/tests test:e2e`. Before: the build fails, because the middleware and `redirects()` are not allowed in an export. After: the whole suite passes.
- **Do:**
  - Set `output: 'export'`, `trailingSlash: false` and the image loader. Remove `redirects()` and `env`. Delete `exactPageRedirects` and its test.
  - Delete `src/middleware.ts` and `[...rest]/page.tsx`.
  - Move the body of `[locale]/not-found.tsx` into a shared view. Render it from `[locale]/not-found.tsx` and from a new page `[locale]/not-found/page.tsx`. The page has `robots: noindex` and is left out of the sitemap. The export then writes `out/bg/not-found.html` and `out/en/not-found.html`.
  - In the three `dynamicParams = true` pages, set `dynamicParams = false` and give `generateStaticParams` every project, unit and page in every locale. Delete `revalidate` from all three pages that have it.
  - Write `worker/index.ts`:
    - run `route`, and answer 410 or the redirect;
    - otherwise fetch the asset path from `env.ASSETS`;
    - when the asset answers 404, or the path is `/<locale>/not-found` itself, serve `/<notFound>/not-found` with status 404.
  - Set `wrangler.jsonc` as in the file map, with `html_handling: "auto-trailing-slash"`. Wrangler's esbuild bundles the TypeScript of `@tekom/i18n` and the JSON table.
  - In `ci.yml`, replace the `next start` step of the SEO check with `wrangler dev`.
- **Done when:** the full e2e suite and the SEO check pass against `wrangler dev`.
- **Commit:** `feat(site): the site builds as static pages and a Worker serves them, with every old address kept (#49)`

## Task 5: the site URL comes from one setting

- **Files:** `src/lib/seo.ts`, `src/lib/seo.test.ts`.
- **Test first:**
  - `siteUrlFrom({ SITE_URL: 'https://tekomltd.com/' })` gives `https://tekomltd.com`.
  - `siteUrlFrom({})` gives `https://tekomltd.com`.
  - `siteUrlFrom({ URL: 'https://x.example' })` gives `https://tekomltd.com`, because `URL` alone is ignored.
  - Delete the three tests that use `CONTEXT`, `URL` and `DEPLOY_PRIME_URL`.
- **Run:** `pnpm --filter @tekom/website test seo.test.ts`. Before: the `URL`-ignored test fails. After: passes.
- **Do:** read `SITE_URL` only.
- **Done when:** `seo.test.ts` passes.
- **Commit:** `refactor(seo): the site address comes from SITE_URL alone (#49)`

## Task 6: main deploys itself, every push and every night

Blocked on the owner's step 1 (the secrets). Build the workflow first; the green run waits for the secrets.

- **Files:** `.github/workflows/deploy.yml`.
- **Test first:** none in code; a workflow cannot run before the secrets exist. The proof is a run: `gh workflow run deploy.yml`, then `gh run watch`. Before the secrets exist: the run fails at `wrangler deploy` with an authentication error. After: it passes.
- **Do:**
  - Triggers: a `push` to `main`, `schedule` `15 22 * * *` (00:15 in Sofia in winter, 01:15 in summer), and `workflow_dispatch`.
  - Build: install, `content:check`, then `pnpm build` with `SITE_URL=https://tekomltd.com`, so the canonical URLs, the sitemap and the share URLs point at the real domain from the first deploy. The `workers.dev` URL is never canonical.
  - Deploy: `wrangler deploy` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
  - Smoke: `pnpm --filter @tekom/tests test:smoke`, with `SITE_URL` set to the `workers.dev` URL that `wrangler deploy` prints. A failed smoke test fails the run, and GitHub emails the owner.
  - Pin the actions by SHA, as `ci.yml` does. Set `concurrency` so that two deploys never overlap.
- **Done when:** one hand-started run is green, and the smoke test in it passes against the `workers.dev` URL.
- **Commit:** `ci(deploy): main goes live on Cloudflare after each push and each night (#49)`

## Task 7: Netlify leaves the repository, and the docs and legal pages name Cloudflare

- **Files:**
  - delete `netlify.toml` and `scripts/netlify-ignore.sh`;
  - change `apps/website/package.json` and `pnpm-lock.yaml`;
  - create `scripts/no-netlify.test.ts`;
  - change `DEPLOYMENT.md`, `CONTENT.md`, `README.md`, `.env-example`, `.mcp.json`, `.gitignore`, `.github/pull_request_template.md`, `tests/playwright.smoke.config.ts`, the comment in `src/content/progress.ts`, and `content/legal/{privacy,cookies}.{bg,en,de}.md`.
- **Test first:** `no-netlify.test.ts` lists the tracked files (`git ls-files`) and fails when any of them contains "netlify" (case-insensitive). It skips:
  - `archive/` and `design/`, which hold the old site;
  - `docs/superpowers/`, the dated record of earlier work, this plan included;
  - the test file itself.

  Its failure message names the files and says that #49 moved the site to Cloudflare.
- **Run:** `pnpm --filter @tekom/website test no-netlify`. Before: fails and names `netlify.toml`, `CONTENT.md`, the legal pages and more. After: passes.
- **Do:**
  - Delete the files and remove `@netlify/plugin-nextjs`.
  - `DEPLOYMENT.md`: the Worker, the two secrets, the nightly run, how to rerun a deploy by hand, and the DNS records for the cutover in #30. Keep the MX records as they are.
  - `CONTENT.md`, in bg and en: there is no preview. After the merge, the live site has the change in about 3 minutes; check it there, also on a phone.
  - The pull request template: the "Deploy Preview" line becomes "After the merge I checked the live page".
  - The legal pages, in bg, en and de: Cloudflare, Inc. (USA) is the host and the only processor of the technical request data. Keep the structure of each paragraph, and keep the transfer basis (the standard contractual clauses and the EU-US Data Privacy Framework). The owner checks the wording before the merge (see Calls).
  - `.mcp.json`: remove the `netlify` server. `.env-example`: remove `NETLIFY_AUTH_TOKEN`. The smoke config's example URL becomes a `workers.dev` address.
- **Done when:** `no-netlify.test.ts` passes, and `pnpm build` still passes.
- **Commit:** `chore(deploy): Netlify leaves the repository, and the docs and legal pages name Cloudflare (#49)`

## Task 8: review of the whole change

- Load `builder:review` on the branch against GitHub issue #49, with the test command above.
- Screenshots: `git worktree add ../tekomltd-shot main`. In it, build and run `next start --port 3001`. On the branch, run `wrangler dev --port 3000`. Both use `CONTENT_ROOT` = `tests/fixtures/content`. A scratch Playwright script shoots `/`, `/projects`, one project and one unit page at 390 px and 1440 px on both servers and diffs them. Any difference beyond anti-aliasing is a finding (non-goal: no change to what visitors see). Remove the worktree after.
- **Done when:** no open Critical or Important finding.

## Outside the repository: the owner's steps

1. In Cloudflare, create an API token with "Edit Cloudflare Workers". Add it to the repository secrets as `CLOUDFLARE_API_TOKEN`, and add the account ID as `CLOUDFLARE_ACCOUNT_ID`. Task 6 waits for this.
2. After Task 6 is green, turn off the Netlify site's builds. The live domain still points at the old host, so no visitor notices.

## Calls

- **The legal pages name Cloudflare as the processor.** Recommend: yes, in this change. Cloudflare's data processing addendum is part of its self-serve terms, so no separate signature is needed. The owner reads the three new paragraphs before the merge. If wrong: the privacy page names the wrong host after the cutover.
- **Status codes stay as today:** 301 for old addresses, 307 for the `/bg` prefix and 308 for a trailing slash. This is my call; changing any of them would change what visitors and search engines get.

## Lens findings

- **Scope.** Workers static assets can read a `_redirects` file, which would save `route.ts`. No change, because that file holds at most 100 pattern rules, has no 410, and cannot do the Bulgarian no-prefix rewrite. A Worker is needed anyway, so one table in one place wins.
- **Scope.** New dependencies:
  - `path-to-regexp@6`: it is the exact syntax of the sources that `buildRedirects` writes, and a matcher of our own would drift from it.
  - `wrangler`: it serves the e2e run and deploys.
- **Architecture.** One owner per fact. `buildRedirects` stays the only source of the redirects, and the Worker reads its output. The image ladder lives in `image-ladder.ts` only. The middleware goes, and the old double path (#39) goes with it.
- **Failure in production.** The nightly build fails, for example because bad content was merged. The live site stays on the last good deploy, and the run emails the owner. Handled by Task 6.
- **Failure in production.** A request for a page that a pull request deleted gives a 404 in the visitor's language. Tested by Task 4.
- **Failure in production.** A `next/image` asks for a width that the script did not cut. The loader falls back to the nearest file that exists. Tested by Task 3.
- **Regression.** The unit pages, built on first visit today, must all exist at build time. Task 4's e2e suite visits them through `sales.spec.ts` and `progress.spec.ts`.
- **Regression.** A `/bg` prefix redirect and a trailing-slash redirect keep their status codes. Tested by Task 1 and Task 4.
- **Performance.** `resize-images` runs on every build, and skips the files it already has. The Worker does one compiled-table lookup per request.
- **Design.** The visitor sees no new screen. The not-found page keeps its language (Task 4), and the logos stay as they are (Task 3). The content editor meets one changed message: the `CONTENT.md` steps and the pull request checklist (Task 7).

## Spec check

| Spec line | Task |
|---|---|
| `CONTENT.md` and the PR template no longer name a Deploy Preview | Task 7 |
| The smoke test passes against the Workers URL | Task 6 |
| Every address in `url-map.json` redirects as on Netlify | Task 2, Task 4 (all of them, in a loop). The redirects from page, service and project files are covered by samples in `redirects.spec.ts`, and the table is built by the same `buildRedirects` as today. |
| On 1 January the ages change without a manual deploy | Task 6 (the nightly run) |
| Anti-goal: a merged change breaks the live site and nobody sees it | Task 6 (smoke test after each deploy) |
| Anti-goal: old WordPress addresses stop redirecting | Task 1, Task 4 |
| Anti-goal: mail breaks during the DNS change | Out of this change: DNS moves in #30. Task 7 writes the MX records into `DEPLOYMENT.md`. |
| Non-goal: no change to what visitors see | Task 4 (the full e2e suite), Task 8 (screenshots) |

## Cold read

Cold read: 2026-12-25, 1 fresh reader(s). Blocker 3, major 7, nit 6. Fixed 15, contested 0, for the person 1, declined 0. Second read: 14 left (major 9, nit 5).

- For the person: finding 3, the legal pages. The fix is in Task 7, and the wording is under Calls.

Second read, left for the owner (not fixed, because a fix would get no reader). The builder settles each one as a ruling in the build, unless the owner says otherwise:

- Major: Task 3 says the script cuts `imageSizes` [64, 128, 256], but its test manifest lists only the ladder widths. Proposed: cut and list both.
- Major: Task 3 does not say what the script reads. Proposed: `public/media` after `sync-media`; the `focus` comes from the content YAML; square crops only for project images; square widths are the ladder widths below the short side, plus the short side.
- Major: the not-found view shows "404" and a link, not a localized heading. Proposed: assert the status and the `lang` attribute, and add no new text.
- Major: the `de` locale is not named. Proposed: every rule and every not-found page covers bg, en and de.
- Major: `wrangler.jsonc` has no `name` and no `compatibility_date`. Proposed: `name: "tekomltd"`, today's date. The smoke URL is `https://tekomltd.<account subdomain>.workers.dev`, stored as the repository variable `WORKERS_URL`.
- Major: Task 5's "before" run already passes. Proposed: the red test is a source check that `seo.ts` no longer reads `CONTEXT`.
- Major: Task 2 compares the url-map keys raw, but `buildRedirects` encodes them. Proposed: compare the encoded form.
- Major: Task 8's screenshot diff has no threshold, and the WebP crops differ slightly from today's images. Proposed: compare the layout boxes (positions and sizes of every element), not the pixels, plus a look by eye.
- Major: a fresh CI checkout has no `public/_img`, so every build cuts every photo. Proposed: cache `public/_img` with `actions/cache`, keyed on the media files.
- Nit: Task 4's "before" fails at `wrangler dev`, not at `next build`.
- Nit: the 410 test exists already; extend it, do not repeat it.
- Nit: in Task 2's test, resolve `CONTENT_ROOT` from `apps/website` (`../../tests/fixtures/content`).
- Nit: Task 3's three-browser check runs on `next start`, which serves `public/_img`.
- Nit: Task 6's done-when waits for the owner's secrets.

## Changes during build

- 2026-12-25: the owner approved the plan and the second-read rulings above as proposed. The owner also approved the legal pages naming Cloudflare in this change. The build applies each ruling.
- Task 1: `route.ts` also exports `compile(table)`, so the Worker compiles the table once at start. path-to-regexp 6 refuses `decode: false`, so each source compiles to a plain RegExp.
- Task 1, after a security review: a redirect that the Worker builds itself starts with exactly one slash. `//host/` and `/bg//host` had sent the browser to another site.
- Task 3: the image manifest lives in `.cache/image-widths.json` and reaches the loader through `env.IMAGE_WIDTHS` in `next.config.ts`, because CI typechecks before it builds. The loader tests are `image-ladder.test.ts`. The script compares a content hash, not a file time, so a CI cache works. It deletes the files of a photo that is gone, so a draft never ships from the cache. Widths stop at 1600, the top of the ladder.
- Task 4: `html_handling` is `drop-trailing-slash`, which matches `trailingSlash: false`. `auto-trailing-slash` could add a slash to an address.
- Task 4: the client router asks for a Bulgarian page's data at `/<address>.txt?_rsc=…` and `/index.txt`. The route sends those to the `/bg` files. Found by the smoke test.
- Task 4: Next's export refuses an empty `generateStaticParams` (E87). The real content has no unit pages yet, so the unit route has one placeholder (`/bg/projects/_/_`), and `postbuild` deletes it.
- Task 4: `tracing.test.ts` guarded the server function's file list. A static export has none, so `export.test.ts` now guards `output: 'export'`.
- Task 4: `pretypecheck` writes `worker/redirects.json`, because CI typechecks before it builds.
- Found during the build: #67 (a date-dependent content test, fixed on this branch) and #68 (flaky rail tests, on main too: 13 of 55 runs fail there, 3 of 50 here).
