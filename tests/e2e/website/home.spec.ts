import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

test.describe('landing page', () => {
    test('has exactly one h1', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('h1')).toHaveCount(1);
    });

    test('the partner services section is the footer Services target', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('section#services')).toHaveCount(1);
    });

    test('the stats are formatted per locale', async ({ page }) => {
        const numbers = async (path: string) => page.goto(path).then(() => page.locator('[data-stat] b').allTextContents());
        expect((await numbers('/'))[1]).toBe('24 000');
        expect((await numbers('/en'))[1]).toBe('24,000');
        expect((await numbers('/de'))[1]).toBe('24.000');
    });

    test('the unconfirmed stat carries an asterisk', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-stat] b').last()).toHaveText('1*');
    });

    test('the crews heading shows a dotted turning phrase that changes within 4 s', async ({ page }) => {
        await page.goto('/en');
        const turn = page.locator('section[data-crews] h2 .turn');
        await turn.scrollIntoViewIfNeeded();
        await expect(turn).toContainText('plaster');
        await expect(turn).not.toContainText('plaster', { timeout: 4500 });
        expect(await turn.evaluate((el) => getComputedStyle(el).textDecorationStyle)).toBe('dotted');
    });

    test('a hover on a crew role turns the matching scene glyph to the accent colour', async ({ page }) => {
        await page.goto('/en');
        const icon = page.locator('svg g[data-tool="plumb"]');
        const before = await icon.evaluate((el) => getComputedStyle(el).stroke);
        await page.locator('li[data-tool="plumb"]').hover();
        const accent = await page.evaluate(() => {
            const probe = document.createElement('i');
            probe.style.color = 'var(--accent)';
            document.body.append(probe);
            return getComputedStyle(probe).color;
        });
        await expect.poll(() => icon.evaluate((el) => getComputedStyle(el).stroke)).toBe(accent);
        expect(before).not.toBe(accent);
    });

    // #62: the crew section names each person's role and tenure; no task line and no "photo pending" stamp.
    test('a crew role shows its name and years at Tekom, with no task line or stamp', async ({ page }) => {
        await page.goto('/en');
        const foreman = page.locator('section[data-crews] li[data-tool="plumb"]');
        await expect(foreman).toContainText('Foreman');
        await expect(foreman).toContainText('22 years at Tekom');
        await expect(foreman).not.toContainText('*');
        await expect(page.locator('section[data-crews] li[data-tool] p')).toHaveCount(0);
        await expect(page.locator('section[data-crews] .stamp')).toHaveCount(0);
        await page.goto('/');
        await expect(page.locator('section[data-crews] li[data-tool="plumb"]')).toContainText('22 години в ТЕКОМ');
    });

    test('the partners section is absent when no partner exists', async ({ page }) => {
        await page.goto('/en');
        await expect(page.locator('[data-partners]')).toHaveCount(0);
        await expect(page.locator('[data-materials]')).toHaveCount(1);
    });

    test('a click on a map pin opens the project page', async ({ page }) => {
        await page.goto('/en');
        const pin = page.locator('[data-map] a[aria-label]').first();
        await pin.scrollIntoViewIfNeeded();
        const href = await pin.getAttribute('href');
        expect(href).toMatch(/^\/en\/projects\/[a-z0-9-]+$/);
        await pin.dispatchEvent('click');
        await expect(page).toHaveURL(new RegExp(`${href}$`));
    });

    test('the map pins a published project that is not on the rail', async ({ page }) => {
        await page.goto('/en');
        await expect(page.locator('[data-rail-track] a[href="/en/projects/stone-chapel"]')).toHaveCount(0);
        await expect(page.locator('[data-map] a[href="/en/projects/stone-chapel"]').first()).toBeAttached();
    });
});

test.describe('landing page, reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('the turning phrase does not change', async ({ page }) => {
        await page.goto('/en');
        const turn = page.locator('section[data-crews] h2 .turn');
        await turn.scrollIntoViewIfNeeded();
        await page.waitForTimeout(4500);
        await expect(turn).toContainText('plaster');
    });
});
