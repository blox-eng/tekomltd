import type { Focus, ProjectImg } from '@/content/cards';
import { squareFile, squareWidths } from '../../lib/image-ladder';

export const OBJECT_POSITION: Record<Focus, string> = {
    center: '50% 50%',
    top: '50% 0%',
    bottom: '50% 100%',
    left: '0% 50%',
    right: '100% 50%'
};

const DEFAULT_WIDTH = 800;

/** Square crops that the build cut (scripts/resize-images.ts), never wider than the short side of the photo. */
export function squareSources(image: ProjectImg) {
    const side = Math.min(image.width, image.height);
    const url = (w: number) => encodeURI(squareFile(image.src, w, image.focus));
    return {
        src: url(Math.min(side, DEFAULT_WIDTH)),
        srcSet: squareWidths(side)
            .map((w) => `${url(w)} ${w}w`)
            .join(', '),
        side
    };
}
