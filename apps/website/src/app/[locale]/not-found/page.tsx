import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import type { Locale } from '@tekom/i18n';
import { NotFoundView } from '@/components/NotFoundView';

/** The export writes this page once per language; the Worker serves it with status 404 for any address with no page. */
export const metadata: Metadata = { robots: { index: false } };

export default async function NotFoundPage({ params }: { params: Promise<{ locale: string }> }) {
    setRequestLocale((await params).locale as Locale);
    return <NotFoundView />;
}
