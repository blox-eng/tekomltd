import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resizeImages } from './resize-images';

const dir = mkdtempSync(join(tmpdir(), 'tekom-resize-'));
const publicDir = join(dir, 'public');
const manifestFile = join(dir, 'generated', 'image-widths.json');
const stateFile = join(dir, 'cache', 'images.json');
const run = () => resizeImages({ publicDir, manifestFile, stateFile, squares: [{ src: '/media/projects/p/photo.jpg', focus: 'center' }] });
const size = async (path: string) => {
    const { width, height, format } = await sharp(join(publicDir, path)).metadata();
    return { width, height, format };
};

beforeAll(async () => {
    mkdirSync(join(publicDir, 'media', 'projects', 'p'), { recursive: true });
    mkdirSync(join(publicDir, 'media', 'brands'), { recursive: true });
    const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#887766' } });
    await blank(1000, 750)
        .jpeg()
        .toFile(join(publicDir, 'media', 'projects', 'p', 'photo.jpg'));
    await blank(300, 100)
        .png()
        .toFile(join(publicDir, 'media', 'brands', 'logo.png'));
    await run();
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('resizeImages', () => {
    it('cuts the square crops of a project photo', async () => {
        expect(await size('_img/media/projects/p/photo-sq640-center.webp')).toEqual({ width: 640, height: 640, format: 'webp' });
        expect(await size('_img/media/projects/p/photo-sq750-center.webp')).toEqual({ width: 750, height: 750, format: 'webp' });
    });

    it('cuts each width up to the original, and none wider', async () => {
        for (const w of [64, 128, 256, 400, 640, 800, 1000]) expect((await size(`_img/media/projects/p/photo-w${w}.webp`)).width).toBe(w);
        expect(() => statSync(join(publicDir, '_img/media/projects/p/photo-w1200.webp'))).toThrow();
    });

    it('keeps a PNG a PNG', async () => {
        expect(await size('_img/media/brands/logo-w256.png')).toEqual({ width: 256, height: 85, format: 'png' });
    });

    it('lists exactly the widths it cut', () => {
        expect(JSON.parse(readFileSync(manifestFile, 'utf8'))).toEqual({
            '/media/brands/logo.png': [64, 128, 256, 300],
            '/media/projects/p/photo.jpg': [64, 128, 256, 400, 640, 800, 1000]
        });
    });

    it('cuts nothing again when no photo changed', async () => {
        expect(await run()).toEqual({ cut: 0, kept: 2 });
    });

    it('deletes the files of a photo that left the media folder, so a draft never ships from the cache', async () => {
        rmSync(join(publicDir, 'media', 'brands', 'logo.png'));
        await run();
        expect(() => statSync(join(publicDir, '_img/media/brands/logo-w64.png'))).toThrow();
        expect(Object.keys(JSON.parse(readFileSync(manifestFile, 'utf8')))).toEqual(['/media/projects/p/photo.jpg']);
    });
});
