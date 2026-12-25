import { loaderFor } from './image-ladder';

/** next/image's loader: the files that scripts/resize-images.ts cut before the build. next.config.ts hands over their widths. */
export default loaderFor(JSON.parse(process.env.IMAGE_WIDTHS ?? '{}'));
