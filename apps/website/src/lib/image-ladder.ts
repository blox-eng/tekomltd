import type { Focus } from '../content/cards';

/** One width ladder for every page, so each image has one set of files. `next.config.ts` hands it to next/image. */
export const LADDER = [400, 640, 800, 1200, 1600];
/** The small widths next/image asks for, for a logo or an icon. */
export const ICON_SIZES = [64, 128, 256];
const MAX = LADDER.at(-1)!;

/** The widths of each photo, relative to `apps/website`: scripts/resize-images.ts writes it, next.config.ts reads it. */
export const IMAGE_WIDTHS_FILE = '.cache/image-widths.json';

export type Manifest = Record<string, readonly number[]>;

/** Each size below the limit, then the limit itself: the build never upscales, and never cuts wider than the ladder. */
const fit = (sizes: readonly number[], limit: number) => {
    const top = Math.min(limit, MAX);
    return [...sizes.filter((w) => w < top), top];
};
export const imageWidths = (width: number) => fit([...ICON_SIZES, ...LADDER], width);
export const squareWidths = (side: number) => fit(LADDER, side);

const stem = (src: string) => src.replace(/\.[^./]+$/, '');
/** A JPEG becomes WebP; a PNG stays PNG, so a logo keeps its sharp edges and its transparency. */
export const widthFile = (src: string, width: number) => `/_img${stem(src)}-w${width}.${/\.png$/i.test(src) ? 'png' : 'webp'}`;
export const squareFile = (src: string, width: number, focus: Focus) => `/_img${stem(src)}-sq${width}-${focus}.webp`;

/** A next/image loader over the files the build cut. Any other file, an SVG among them, is served as it is. */
export const loaderFor =
    (manifest: Manifest) =>
    ({ src, width }: { src: string; width: number }) => {
        const widths = manifest[src];
        if (!widths) return src;
        return encodeURI(widthFile(src, widths.find((w) => w >= width) ?? widths.at(-1)!));
    };
