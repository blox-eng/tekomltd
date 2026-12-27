import { describe, expect, it } from 'vitest';
import { FOCUS } from '../../content/schema';
import { OBJECT_POSITION, squareSources } from './square';

const photo = { src: '/media/projects/river-house/garden.jpg', width: 2400, height: 1600, alt: 'Garden', focus: 'center' as const };
const widthsOf = (srcSet: string) => srcSet.split(', ').map((s) => s.split(' ')[1]);

describe('OBJECT_POSITION', () => {
    it('maps every focus to a CSS object-position', () => {
        expect(OBJECT_POSITION).toEqual({ center: '50% 50%', top: '50% 0%', bottom: '50% 100%', left: '0% 50%', right: '100% 50%' });
        expect(Object.keys(OBJECT_POSITION).sort()).toEqual([...FOCUS].sort());
    });
});

describe('squareSources', () => {
    it('serves square crops that the build cut, from a fixed width ladder', () => {
        const { src, srcSet } = squareSources(photo);
        expect(src).toBe('/_img/media/projects/river-house/garden-sq800-center.webp');
        expect(widthsOf(srcSet)).toEqual(['400w', '640w', '800w', '1200w', '1600w']);
        expect(srcSet).toContain('/_img/media/projects/river-house/garden-sq1200-center.webp 1200w');
    });

    it('never upscales: no crop is wider than the short side of the photo', () => {
        const { srcSet, src, side } = squareSources({ ...photo, width: 700, height: 1000 });
        expect(side).toBe(700);
        expect(widthsOf(srcSet)).toEqual(['400w', '640w', '700w']);
        expect(src).toContain('-sq700-center.webp');
    });

    it('names the crop by its focus', () => {
        expect(squareSources({ ...photo, focus: 'top' }).src).toContain('-sq800-top.webp');
    });

    it('encodes non-ASCII names and spaces, so the srcset stays one URL per width', () => {
        const { srcSet } = squareSources({ ...photo, src: '/media/projects/a/снимка 1.jpg' });
        expect(srcSet).toContain('/_img/media/projects/a/%D1%81%D0%BD%D0%B8%D0%BC%D0%BA%D0%B0%201-sq400-center.webp 400w');
    });
});
