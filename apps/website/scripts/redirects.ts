import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { urlMapFrom } from '../src/content/paths';
import { allProjectSlugs } from '../src/content/projects';
import { allPageSlugs } from '../src/content/public-info';
import { allServiceSlugs } from '../src/content/services';
import { buildRedirects } from '../src/lib/redirects';

/** Writes every old address and its new page, for the Worker to answer. Runs from `apps/website`, before the build. */
export function writeRedirects(outFile: string): number {
    // `archive` entries of the url map are deliberately absent: they stay unpublished.
    const urlMap: { files: Record<string, string> } = JSON.parse(readFileSync(urlMapFrom(resolve(process.cwd(), '..', '..')), 'utf8'));
    const redirects = buildRedirects(allProjectSlugs(), Object.entries(urlMap.files), allPageSlugs(), allServiceSlugs());
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, JSON.stringify(redirects.map(({ source, destination, statusCode }) => ({ source, destination, statusCode }))));
    return redirects.length;
}

if (process.argv[1] && basename(process.argv[1]) === 'redirects.ts') {
    const count = writeRedirects(join(process.cwd(), 'worker', 'redirects.json'));
    console.log(`redirects: ${count} old addresses written to worker/redirects.json`);
}
