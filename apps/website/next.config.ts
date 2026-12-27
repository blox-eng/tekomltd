import { existsSync, readFileSync } from 'node:fs';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { ICON_SIZES, IMAGE_WIDTHS_FILE, LADDER } from './src/lib/image-ladder';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Static pages in `out/`. The Worker (worker/index.ts) answers the old addresses, the Bulgarian prefix and the 404s. */
const nextConfig: NextConfig = {
    output: 'export',
    trailingSlash: false,
    reactStrictMode: true,
    poweredByHeader: false,
    // Workspace packages ship TypeScript source.
    transpilePackages: ['@tekom/ui', '@tekom/i18n'],
    // The build cuts every width before it runs (scripts/resize-images.ts); no image server resizes on request.
    images: { loader: 'custom', loaderFile: './src/lib/image-loader.ts', deviceSizes: LADDER, imageSizes: ICON_SIZES },
    // Empty before the first build; the loader then fails the export (src/lib/image-loader.ts).
    env: { IMAGE_WIDTHS: existsSync(IMAGE_WIDTHS_FILE) ? readFileSync(IMAGE_WIDTHS_FILE, 'utf8') : '' }
};

export default withNextIntl(nextConfig);
