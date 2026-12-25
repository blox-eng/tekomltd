import redirects from './redirects.json';
import { compile, route } from './route';

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };

const table = compile(redirects);

/** Answers every request in front of the static pages in `out/`: old addresses, the Bulgarian prefix, and 404s in the visitor's language. */
export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const answer = route(url, table);
        if (answer.kind === 'gone') return new Response(null, { status: 410 });
        if (answer.kind === 'redirect') return new Response(null, { status: answer.status, headers: { location: answer.to } });

        const notFound = `/${answer.notFound}/not-found`;
        if (answer.path !== notFound) {
            const asset = await env.ASSETS.fetch(new Request(new URL(answer.path, url), request));
            if (asset.status !== 404) return asset;
        }
        const page = await env.ASSETS.fetch(new Request(new URL(notFound, url)));
        return new Response(page.body, { status: 404, headers: page.headers });
    }
};
