import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Redirect } from '../worker/route';

const dir = mkdtempSync(join(tmpdir(), 'tekom-redirects-'));
const outFile = join(dir, 'redirects.json');
let table: Redirect[];

beforeAll(async () => {
    process.env.CONTENT_ROOT = resolve(__dirname, '../../../tests/fixtures/content');
    const { writeRedirects } = await import('./redirects');
    writeRedirects(outFile);
    table = JSON.parse(readFileSync(outFile, 'utf8'));
});
afterAll(() => {
    delete process.env.CONTENT_ROOT;
    rmSync(dir, { recursive: true, force: true });
});

describe('writeRedirects', () => {
    it('writes the project and page redirects of the content', () => {
        expect(table).toContainEqual({ source: '/project-view/1001/:rest*', destination: '/projects/river-house', statusCode: 301 });
        expect(table).toContainEqual({ source: '/company/about-us', destination: '/about', statusCode: 301 });
    });

    it('writes every old file address of the url map, as the browser requests it', async () => {
        const { encodePath } = await import('../src/lib/redirects');
        const urlMap: { files: Record<string, string> } = JSON.parse(
            readFileSync(resolve(__dirname, '../../../design/wordpress-snapshot/url-map.json'), 'utf8')
        );
        const sources = new Set(table.map((r) => r.source));
        expect(Object.keys(urlMap.files).filter((from) => !sources.has(encodePath(from)))).toEqual([]);
    });

    it('writes each source once', () => {
        expect(new Set(table.map((r) => r.source)).size).toBe(table.length);
    });
});
