import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

const workflow = parse(readFileSync(resolve(__dirname, '../../../.github/workflows/deploy.yml'), 'utf8'));
const build = workflow.jobs.deploy.steps.find((s: { run?: string }) => s.run === 'pnpm build');

// The ages and years count from the day of the build. The runner is in UTC, so the 00:15 Sofia run of 1 January
// would still build the old year (#49 review).
it('builds the site in Sofia time, so the ages roll over on 1 January in Bulgaria', () => {
    expect(build.env.TZ).toBe('Europe/Sofia');
});
