import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

const REPO = resolve(__dirname, '..', '..', '..');
// The old site and the dated record of earlier work keep their history; this file names what it guards.
const SKIP = [/^archive\//, /^design\//, /^docs\/superpowers\//, /^apps\/website\/scripts\/no-netlify\.test\.ts$/];

it('names no Netlify in any build file, doc or legal page, since the site moved to Cloudflare (#49)', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8' }).split('\0').filter(Boolean);
    expect(files.length).toBeGreaterThan(100);
    const naming = files.filter((f) => !SKIP.some((s) => s.test(f))).filter((f) => /netlify/i.test(readFileSync(join(REPO, f), 'utf8')));
    expect(naming, 'These files still name Netlify. The site runs on Cloudflare Workers since #49: see DEPLOYMENT.md.').toEqual([]);
});
