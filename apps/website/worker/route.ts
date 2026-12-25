import { pathToRegexp } from 'path-to-regexp';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@tekom/i18n';

export type Redirect = { source: string; destination: string; statusCode: number };
export type Table = readonly { pattern: RegExp; destination: string }[];
export type Route = { kind: 'gone' } | { kind: 'redirect'; to: string; status: 301 | 307 | 308 } | { kind: 'asset'; path: string; notFound: Locale };

/** WordPress admin addresses are gone for good. Nothing else under /wp-* is answered here. */
const GONE = /^\/(wp-admin(\/|$)|wp-login\.php$|xmlrpc\.php$)/;
/** Files and build output: served as they are, never rewritten to a locale. */
const FILE = /^\/(_next|_img|og)\/|\.[a-z0-9]+$/i;
const PREFIXED = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

/** Next's redirect syntax: sources are path-to-regexp patterns, matched without case and with an optional trailing slash. */
export const compile = (redirects: readonly Redirect[]): Table => redirects.map(({ source, destination }) => ({ pattern: pathToRegexp(source), destination }));

/** A path on this site: `//host` would send the browser to another one. */
const local = (path: string) => '/' + path.replace(/^\/+/, '');

/** An address under /bg, which Bulgarian never uses: it only redirects. */
const isPrefixed = (path: string) => path === `/${DEFAULT_LOCALE}` || path.startsWith(`/${DEFAULT_LOCALE}/`);

const localeOf = (path: string): Locale => PREFIXED.find((l) => path === `/${l}` || path.startsWith(`/${l}/`)) ?? DEFAULT_LOCALE;

/** What one request gets: gone, a redirect, or the static file to serve, with the language of its 404. */
export function route(url: URL, table: Table): Route {
    const { pathname: path, search } = url;
    if (GONE.test(path)) return { kind: 'gone' };

    const old = table.find(({ pattern }) => pattern.test(path));
    if (old) return { kind: 'redirect', to: old.destination + search, status: 301 };

    // The client router asks for a page's data as <address>.txt?_rsc=…, and for the home page as /index.txt.
    if (url.searchParams.has('_rsc') && path.endsWith('.txt')) {
        const page = path === '/index.txt' ? '/' : path.slice(0, -'.txt'.length);
        if (localeOf(page) === DEFAULT_LOCALE && !isPrefixed(page))
            return { kind: 'asset', path: `/${DEFAULT_LOCALE}${page === '/' ? '' : page}.txt`, notFound: DEFAULT_LOCALE };
    }

    const notFound = localeOf(path);
    if (FILE.test(path)) return { kind: 'asset', path, notFound };

    if (path.length > 1 && path.endsWith('/')) return { kind: 'redirect', to: local(path.replace(/\/+$/, '')) + search, status: 308 };

    // Bulgarian has no prefix: /bg/x is the address of nothing but a redirect, and /x is served from the /bg/x file.
    if (isPrefixed(path)) return { kind: 'redirect', to: local(path.slice(DEFAULT_LOCALE.length + 1)) + search, status: 307 };
    if (notFound !== DEFAULT_LOCALE) return { kind: 'asset', path, notFound };
    return { kind: 'asset', path: path === '/' ? `/${DEFAULT_LOCALE}` : `/${DEFAULT_LOCALE}${path}`, notFound };
}
