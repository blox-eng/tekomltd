import { Link } from '@/i18n/navigation';

/** What a visitor sees at an address with no page, in the language of that address. */
export function NotFoundView() {
    return (
        <div className="wrap page">
            <h1>404</h1>
            <p>
                <Link href="/" className="link">
                    Tekom <span className="ar">→</span>
                </Link>
            </p>
        </div>
    );
}
