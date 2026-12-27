import { expect, it } from 'vitest';
import nextConfig from '../../next.config';

// No page renders on request: the build reads content/ once, and the Worker serves the files in out/ (#49).
// A server feature (ISR, middleware, an API route) would fail the export; it needs a new plan, not a config change.
it('builds the site as static files', () => expect(nextConfig.output).toBe('export'));
