import localFont from 'next/font/local';

// The font files live in the repo (OFL, Latin + Cyrillic), so a build never waits on Google Fonts (#53).
export const display = localFont({
    src: [
        { path: './fonts/CormorantGaramond-Variable.woff2', weight: '400 500', style: 'normal' },
        { path: './fonts/CormorantGaramond-Italic-Variable.woff2', weight: '400 500', style: 'italic' }
    ],
    display: 'swap',
    variable: '--f-display'
});
export const body = localFont({
    src: [{ path: './fonts/SofiaSans-Variable.woff2', weight: '300 600', style: 'normal' }],
    display: 'swap',
    variable: '--f-body'
});
export const mono = localFont({
    src: [
        { path: './fonts/IBMPlexMono-Regular.woff2', weight: '400', style: 'normal' },
        { path: './fonts/IBMPlexMono-Medium.woff2', weight: '500', style: 'normal' }
    ],
    display: 'swap',
    variable: '--f-mono'
});
