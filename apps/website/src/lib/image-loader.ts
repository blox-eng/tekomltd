import { IMAGE_WIDTHS_FILE, loaderFor } from './image-ladder';

const widths = process.env.IMAGE_WIDTHS;
if (!widths) throw new Error(`${IMAGE_WIDTHS_FILE} is missing: run pnpm resize-images (prebuild and predev run it)`);

/** next/image's loader: the files that scripts/resize-images.ts cut before the build. next.config.ts hands over their widths. */
export default loaderFor(JSON.parse(widths));
