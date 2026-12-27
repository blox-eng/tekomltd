import { describe, expect, it } from 'vitest';
import { imageWidths, loaderFor, squareWidths } from './image-ladder';

const loader = loaderFor({ '/media/a.jpg': [400, 640, 800, 1000], '/brands/logo.png': [64, 128, 200] });

describe('loaderFor', () => {
    it('serves the file cut at the asked width', () => {
        expect(loader({ src: '/media/a.jpg', width: 640 })).toBe('/_img/media/a-w640.webp');
    });
    it('serves the smallest file at least as wide as asked', () => {
        expect(loader({ src: '/media/a.jpg', width: 750 })).toBe('/_img/media/a-w800.webp');
    });
    it('serves the widest file, the original width, when asked for more', () => {
        expect(loader({ src: '/media/a.jpg', width: 1920 })).toBe('/_img/media/a-w1000.webp');
    });
    it('keeps a PNG a PNG', () => {
        expect(loader({ src: '/brands/logo.png', width: 128 })).toBe('/_img/brands/logo-w128.png');
    });
    it('serves an SVG, or a file the build did not cut, unchanged', () => {
        expect(loader({ src: '/brands/x.svg', width: 128 })).toBe('/brands/x.svg');
        expect(loader({ src: '/media/new.jpg', width: 128 })).toBe('/media/new.jpg');
    });
});

describe('widths', () => {
    it('cuts every size below the original, plus the original, up to 1600', () => {
        expect(imageWidths(1000)).toEqual([64, 128, 256, 400, 640, 800, 1000]);
        expect(imageWidths(3000)).toEqual([64, 128, 256, 400, 640, 800, 1200, 1600]);
        expect(imageWidths(100)).toEqual([64, 100]);
    });
    it('cuts squares from the ladder only', () => {
        expect(squareWidths(750)).toEqual([400, 640, 750]);
        expect(squareWidths(1600)).toEqual([400, 640, 800, 1200, 1600]);
    });
});
