import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

/** The e2e suite runs on this fixed content, never on content/: a content-only pull request cannot break it. */
const FIXTURE_CONTENT = resolve(__dirname, 'fixtures', 'content');

export default defineConfig({
    testDir: './e2e',
    // The fixture content leaves descriptions out on purpose; the SEO guard runs on the real content instead (CI check job, smoke).
    testIgnore: /seo\.spec\.ts/,
    fullyParallel: true,
    retries: 0,
    reporter: 'line',
    use: {
        baseURL: BASE_URL,
        trace: 'on-first-retry'
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] }
        },
        // Layout that browsers render differently (square thumbnails) also runs in Firefox and WebKit.
        { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /thumbnails\.spec\.ts/ },
        { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: /thumbnails\.spec\.ts/ }
    ],
    // Builds the fixture content and serves it through the Worker, as Cloudflare does: the e2e run tests what ships.
    // A server that is already running may serve other content, so it is never reused.
    webServer: {
        command: `pnpm --filter @tekom/website build && pnpm --filter @tekom/website exec wrangler dev --port ${new URL(BASE_URL).port || 3000}`,
        url: BASE_URL,
        reuseExistingServer: false,
        cwd: '..',
        timeout: 300_000,
        env: { CONTENT_ROOT: FIXTURE_CONTENT }
    }
});
