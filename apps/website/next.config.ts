import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { urlMapFrom } from './src/content/paths';
import { allProjectSlugs } from './src/content/projects';
import { allPageSlugs } from './src/content/public-info';
import { allServiceSlugs } from './src/content/services';
import { ICON_SIZES, IMAGE_WIDTHS_FILE, LADDER } from './src/lib/image-ladder';
import { buildRedirects, exactPageRedirects } from './src/lib/redirects';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Old WordPress file addresses → new paths, written by the importer. `archive` entries are deliberately absent: they stay unpublished. */
const urlMap: { files: Record<string, string> } = JSON.parse(readFileSync(urlMapFrom(resolve(process.cwd(), '..', '..')), 'utf8'));

if (!existsSync(IMAGE_WIDTHS_FILE)) throw new Error(`${IMAGE_WIDTHS_FILE} is missing: run pnpm resize-images (prebuild and predev run it)`);

const redirects = buildRedirects(allProjectSlugs(), Object.entries(urlMap.files), allPageSlugs(), allServiceSlugs());

const nextConfig: NextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    // Workspace packages ship TypeScript source.
    transpilePackages: ['@tekom/ui', '@tekom/i18n'],
    // The build cuts every width before it runs (scripts/resize-images.ts); no image server resizes on request.
    images: { loader: 'custom', loaderFile: './src/lib/image-loader.ts', deviceSizes: LADDER, imageSizes: ICON_SIZES },
    // A page rendered on request (a 404, an ISR refresh) reads content/; the server function must carry its text files and the floor plans.
    outputFileTracingRoot: resolve(process.cwd(), '..', '..'),
    outputFileTracingIncludes: { '/**': ['../../content/**/*.yaml', '../../content/**/*.md', '../../content/**/*.svg'] },
    // Read by the middleware, which answers these before any routing (src/middleware.ts).
    env: { PAGE_REDIRECTS: JSON.stringify(exactPageRedirects(redirects)), IMAGE_WIDTHS: readFileSync(IMAGE_WIDTHS_FILE, 'utf8') },
    async redirects() {
        return redirects;
    }
};

export default withNextIntl(nextConfig);
