import { describe, expect, it } from 'vitest';
import { compile, route } from './route';

const table = compile([
    { source: '/privacy-policy', destination: '/privacy', statusCode: 301 },
    { source: '/project-view/1001/:rest*', destination: '/projects/river-house', statusCode: 301 },
    { source: `/${encodeURIComponent('за-нас')}`, destination: '/about', statusCode: 301 },
    { source: '/wp-content/uploads/old.pdf', destination: '/projects', statusCode: 301 }
]);
const at = (path: string) => route(new URL(`https://tekomltd.com${path}`), table);

describe('route', () => {
    it.each(['/wp-admin', '/wp-admin/', '/wp-admin/x', '/wp-login.php', '/xmlrpc.php'])('%s is gone', (path) => {
        expect(at(path)).toEqual({ kind: 'gone' });
    });

    it('leaves the rest of /wp-* alone', () => {
        expect(at('/wp-content/x.jpg')).toEqual({ kind: 'asset', path: '/wp-content/x.jpg', notFound: 'bg' });
    });

    it.each(['/privacy-policy', '/privacy-policy/'])('redirects the exact old address %s with 301', (path) => {
        expect(at(path)).toEqual({ kind: 'redirect', to: '/privacy', status: 301 });
    });

    it('keeps the query string on a redirect', () => {
        expect(at('/privacy-policy?ref=x')).toEqual({ kind: 'redirect', to: '/privacy?ref=x', status: 301 });
    });

    it.each(['/project-view/1001/sub/page', '/project-view/1001', '/project-view/1001/'])('matches the pattern for %s', (path) => {
        expect(at(path)).toEqual({ kind: 'redirect', to: '/projects/river-house', status: 301 });
    });

    it('matches a Cyrillic old address as the browser sends it', () => {
        expect(at('/за-нас/')).toEqual({ kind: 'redirect', to: '/about', status: 301 });
    });

    it('redirects an old file address before it looks for the file', () => {
        expect(at('/wp-content/uploads/old.pdf')).toEqual({ kind: 'redirect', to: '/projects', status: 301 });
    });

    it.each(['/media/x.jpg', '/icon.svg', '/sitemap.xml', '/robots.txt', '/_next/static/chunks/a', '/_img/media/a-w400.webp', '/og/home'])(
        'serves %s unchanged',
        (path) => {
            expect(at(path)).toEqual({ kind: 'asset', path, notFound: 'bg' });
        }
    );

    it.each([
        ['/index.txt?_rsc=a1', '/bg.txt'],
        ['/projects.txt?_rsc=a1', '/bg/projects.txt'],
        ['/projects/river-house.txt?_rsc=a1', '/bg/projects/river-house.txt'],
        ['/en/projects.txt?_rsc=a1', '/en/projects.txt'],
        ['/en.txt?_rsc=a1', '/en.txt'],
        ['/de.txt?_rsc=a1', '/de.txt'],
        ['/bg.txt?_rsc=a1', '/bg.txt'],
        ['/robots.txt', '/robots.txt']
    ])('serves the page data that the client router asks for at %s from %s', (path, asset) => {
        expect(at(path)).toMatchObject({ kind: 'asset', path: asset });
    });

    it.each([
        ['/about/', '/about'],
        ['/en/projects/', '/en/projects'],
        ['/about/?a=1', '/about?a=1'],
        ['/bg/', '/bg']
    ])('sends %s to %s with 308', (path, to) => {
        expect(at(path)).toEqual({ kind: 'redirect', to, status: 308 });
    });

    it.each([
        ['/bg', '/'],
        ['/bg/projects', '/projects'],
        ['/bg/projects?x=1', '/projects?x=1']
    ])('sends the Bulgarian prefix %s to %s with 307', (path, to) => {
        expect(at(path)).toEqual({ kind: 'redirect', to, status: 307 });
    });

    it.each([
        ['/', '/bg', 'bg'],
        ['/projects', '/bg/projects', 'bg'],
        ['/projects/river-house/a1', '/bg/projects/river-house/a1', 'bg'],
        ['/en', '/en', 'en'],
        ['/en/projects', '/en/projects', 'en'],
        ['/de/projects', '/de/projects', 'de']
    ])('serves %s from %s', (path, asset, notFound) => {
        expect(at(path)).toEqual({ kind: 'asset', path: asset, notFound });
    });

    it.each([
        ['/en/nope', 'en'],
        ['/de/nope', 'de'],
        ['/nope', 'bg'],
        ['/english', 'bg']
    ])('answers a missing %s in %s', (path, notFound) => {
        expect(at(path)).toMatchObject({ notFound });
    });

    it.each(['//evil.example/', '//evil.example//', '/bg//evil.example', '/bg//evil.example/', '/\\evil.example/'])(
        'never sends %s to another site',
        (path) => {
            const r = at(path);
            if (r.kind === 'redirect') expect(new URL(r.to, 'https://tekomltd.com').origin).toBe('https://tekomltd.com');
        }
    );
});
