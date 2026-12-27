import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, posix, relative, sep } from 'node:path';
import sharp from 'sharp';
import type { Focus } from '../src/content/cards';
import { allProjectSlugs, getProject } from '../src/content/projects';
import { IMAGE_WIDTHS_FILE, imageWidths, type Manifest, squareFile, squareWidths, widthFile } from '../src/lib/image-ladder';

const RASTER = new Set(['.jpg', '.jpeg', '.png', '.webp']);

type Square = { src: string; focus: Focus };
type Options = { publicDir: string; manifestFile: string; stateFile: string; squares: readonly Square[] };
type State = Record<string, { hash: string; files: string[] }>;

const files = (dir: string): string[] =>
    existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)])) : [];
const readJson = <T>(file: string, fallback: T): T => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
const writeJson = (file: string, value: unknown) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
};

/**
 * Cuts every image under `public/media` into the widths next/image asks for, and each project photo into its square crops,
 * under `public/_img`. A photo whose bytes did not change since the last run is kept as it is. Files of a photo that is
 * gone are deleted. Writes the widths of each photo to `manifestFile` for the loader.
 */
export async function resizeImages({ publicDir, manifestFile, stateFile, squares }: Options) {
    const before = readJson<State>(stateFile, {});
    const state: State = {};
    const manifest: Manifest = {};
    let cut = 0;
    let kept = 0;

    for (const path of files(join(publicDir, 'media'))
        .filter((f) => RASTER.has(extname(f).toLowerCase()))
        .sort()) {
        const src = '/' + relative(publicDir, path).split(sep).join(posix.sep);
        const bytes = readFileSync(path);
        const hash = createHash('sha1').update(bytes).digest('hex');
        // Orientation 5 to 8 turns the photo a quarter, as the browser shows it.
        const meta = await sharp(bytes).metadata();
        const [width, height] = (meta.orientation ?? 1) >= 5 ? [meta.height!, meta.width!] : [meta.width!, meta.height!];
        const widths = imageWidths(width);
        const crops = squares.filter((s) => s.src === src).flatMap(({ focus }) => squareWidths(Math.min(width, height)).map((w) => ({ w, focus })));
        const jobs = [
            ...widths.map((w) => ({ file: widthFile(src, w), make: () => resized(bytes, src).resize({ width: w }) })),
            ...crops.map(({ w, focus }) => ({
                file: squareFile(src, w, focus),
                make: () => sharp(bytes).rotate().resize({ width: w, height: w, fit: 'cover', position: focus }).webp({ quality: 80 })
            }))
        ];
        manifest[src] = widths;
        state[src] = { hash, files: jobs.map((j) => j.file) };

        const done = before[src]?.hash === hash && jobs.every((j) => existsSync(join(publicDir, j.file)));
        if (done) {
            kept++;
            continue;
        }
        for (const { file, make } of jobs) {
            mkdirSync(dirname(join(publicDir, file)), { recursive: true });
            await make().toFile(join(publicDir, file));
        }
        cut++;
    }

    const wanted = new Set(Object.values(state).flatMap((s) => s.files.map((f) => join(publicDir, f))));
    for (const file of files(join(publicDir, '_img'))) if (!wanted.has(file)) rmSync(file);
    writeJson(manifestFile, manifest);
    writeJson(stateFile, state);
    return { cut, kept };
}

/** A JPEG becomes WebP at quality 80; a PNG stays PNG. */
const resized = (bytes: Buffer, src: string) => {
    const image = sharp(bytes).rotate();
    return /\.png$/i.test(src) ? image.png() : image.webp({ quality: 80 });
};

/** Every project photo gets centred squares, for the progress updates; a gallery photo also gets its own focus. */
const projectSquares = (publicDir: string): Square[] => {
    const photos = files(join(publicDir, 'media', 'projects')).filter((f) => RASTER.has(extname(f).toLowerCase()));
    const centred = photos.map((f) => ({ src: '/' + relative(publicDir, f).split(sep).join(posix.sep), focus: 'center' as const }));
    const focused = allProjectSlugs().flatMap(({ slug }) => getProject(slug, 'bg')!.images.map(({ src, focus }) => ({ src, focus })));
    const seen = new Set<string>();
    return [...centred, ...focused].filter((s) => !seen.has(`${s.src} ${s.focus}`) && seen.add(`${s.src} ${s.focus}`));
};

if (process.argv[1] && basename(process.argv[1]) === 'resize-images.ts') {
    const publicDir = join(process.cwd(), 'public');
    resizeImages({
        publicDir,
        manifestFile: join(process.cwd(), IMAGE_WIDTHS_FILE),
        stateFile: join(process.cwd(), '.cache', 'images.json'),
        squares: projectSquares(publicDir)
    }).then(({ cut, kept }) => console.log(`resize-images: ${cut} photos cut, ${kept} kept from the last run`));
}
