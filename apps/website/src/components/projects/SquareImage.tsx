import type { ProjectImg } from '@/content/cards';
import { OBJECT_POSITION, squareSources } from './square';

type Props = { image: ProjectImg; sizes: string; eager?: boolean };

/** A 1:1 thumbnail: a square crop that the build cut, in a box that CSS keeps square. */
export function SquareImage({ image, sizes, eager = false }: Props) {
    const { src, srcSet, side } = squareSources(image);
    return (
        <img
            src={src}
            srcSet={srcSet}
            sizes={sizes}
            width={side}
            height={side}
            alt={image.alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            style={{ objectPosition: OBJECT_POSITION[image.focus] }}
        />
    );
}
