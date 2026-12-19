# @saasrectory/sdk

A typed client for the [Saasrectory API](https://saasrectory.com/developers). No dependencies. Runs wherever `fetch` and Web Crypto exist: Node 20+, Deno, Bun, browsers and edge runtimes.

> Not on npm yet, and the package name is not final. Until it is published, build it from this repository.

```sh
npm install @saasrectory/sdk
```

```ts
import { Saasrectory } from '@saasrectory/sdk';

const client = new Saasrectory({ apiKey: process.env.SAASRECTORY_API_KEY });
```

| Option | Default | |
| --- | --- | --- |
| `apiKey` | none | A key from <https://saasrectory.com/me/api>. Public reads work without one, at a lower rate limit. |
| `baseUrl` | `https://saasrectory.com/api/v1` | |
| `fetch` | the runtime's `fetch` | Pass your own to add a timeout, a proxy or logging. |
| `maxRetries` | `2` | See [Retries](#retries). |

Keep the key on a server. A browser page on another site can read the public endpoints without a key, but the API does not accept writes from one.

## Products

```ts
// One page. Every filter is optional.
const page = await client.products.list({ q: 'crm', category: 'Sales', pricing: 'Freemium', has: 'api', sort: 'votes', limit: 50 });
console.log(page.data.map((p) => p.name), page.next_cursor);

// Every match, across pages.
for await (const product of client.products.iterate({ tag: 'open-source' })) console.log(product.slug, product.votes);

const product = await client.products.get('acme');
const { data: alternatives, listed } = await client.products.alternatives('intercom'); // works for products that are not listed too
const { data: badges } = await client.products.badges('acme'); // each has image_url and image_url_dark
```

With a key that has the write scope:

```ts
const draft = await client.products.create(
  { name: 'Acme', tagline: 'Invoices that send themselves', url: 'https://acme.example', category: 'Finance', pricing: 'Freemium' },
  { idempotencyKey: crypto.randomUUID() },
);
console.log(draft.state, draft.manage_url); // "draft": a person finishes the launch on the site, at manage_url

await client.products.update('acme', { description: 'Longer text.', pitch: { problem: 'Chasing late invoices' } });
await client.products.setTags('acme', ['invoicing', 'accounting']);
await client.products.setIntro('acme', '## What it does\n\nAcme sends your invoices on the day they are due...');
await client.products.setFaq('acme', [{ q: 'Is there a free plan?', a: 'Yes, up to five invoices a month, for as long as you like.' }]);
await client.products.setConnect('acme', { api: { docs: 'https://acme.example/docs', style: 'rest', auth: ['bearer'] } });

await client.products.vote('acme');
await client.products.unvote('acme');
```

A draft goes live only through the site: picking a plan and a day, verifying the badge or paying, and submitting. The API has no endpoint for those steps.

## Reviews

```ts
const { data: reviews } = await client.reviews.list('acme', { limit: 10 });
for await (const review of client.reviews.iterate('acme')) console.log(review.rating, review.title);

await client.reviews.create('acme', { rating: 5, title: 'Paid for itself', body: 'We stopped chasing invoices in the first week.', ease: 5 });
```

## Launches

```ts
const today = await client.launches.list();
const board = await client.launches.list({ day: '2026-01-31' }); // a UTC day, best first
```

## Categories and tags

```ts
const { data: categories } = await client.categories.list(); // [{ name, count }]
const { data: tags } = await client.tags.list();             // [{ tag, count }], most used first
```

## Hubs

Live listings that have an MCP server, a command-line tool or a public API, most upvoted first.

```ts
const servers = await client.hubs.mcpServers({ category: 'Developer Tools' });
const clis = await client.hubs.clis();
const apis = await client.hubs.apis({ limit: 100 });

for await (const product of client.hubs.iterate('mcpServers')) console.log(product.name, product.connect.mcp?.url);
```

## Me

Needs a key.

```ts
const me = await client.me.get();            // handle, xp, level, scopes
const { data: mine } = await client.me.products(); // your listings at every stage, with state and manage_url
```

## Webhooks

Needs a key; changes need the write scope.

```ts
const hook = await client.webhooks.create({ url: 'https://acme.example/hooks/saasrectory', events: ['review.created', 'product.launched'] });
saveSomewhereSafe(hook.secret); // shown only now, and after rotating

await client.webhooks.list();
await client.webhooks.get(hook.id);
await client.webhooks.update(hook.id, { events: ['review.created'] });
const rotated = await client.webhooks.update(hook.id, { rotate_secret: true }); // rotated.secret is the new one
await client.webhooks.update(hook.id, { enabled: true });                       // turns one back on after it was switched off
const result = await client.webhooks.test(hook.id);                             // sends a ping: { delivered, status, error }
for await (const delivery of client.webhooks.iterateDeliveries(hook.id)) console.log(delivery.type, delivery.last_status);
await client.webhooks.delete(hook.id);
```

Events: `product.submitted`, `product.approved`, `product.rejected`, `product.launched`, `product.updated`, `review.created`, `comment.created`, `vote.milestone`, `badge.verified`, `badge.lapsed`, `payment.received`, `endpoint.down`, `endpoint.recovered`, and `ping` from the test call.

### Verifying a delivery

Every delivery is signed in the `Saasrectory-Signature` header: `t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body" with the webhook's secret>`. `verifyWebhook` returns the event, or `null` when the signature is wrong, malformed or older than the tolerance (300 seconds by default). Give it the body exactly as it arrived, not parsed and re-serialised.

```ts
import { verifyWebhook } from '@saasrectory/sdk';

export async function POST(request: Request): Promise<Response> {
  const event = await verifyWebhook(await request.text(), request.headers.get('Saasrectory-Signature'), process.env.SAASRECTORY_WEBHOOK_SECRET!);
  if (!event) return new Response('Bad signature', { status: 400 });
  if (event.type === 'review.created') console.log(event.data.product?.slug, event.data.review);
  return new Response(null, { status: 204 });
}
```

Answer 2xx within 5 seconds. Anything else is tried again, 6 times over about a day, so use `event.id` to ignore one you have already handled.

## Everything else

```ts
await client.index();       // where the docs, the OpenAPI description and the MCP server are
await client.openapi();     // the OpenAPI 3.1 description
await client.leaderboard(); // the top 50 members by XP
```

## Errors

Any answer that is not 2xx throws a `SaasrectoryError`.

```ts
import { SaasrectoryError } from '@saasrectory/sdk';

try {
  await client.products.update('acme', { tagline: 'x' });
} catch (e) {
  if (!(e instanceof SaasrectoryError)) throw e; // a network failure
  e.status;    // 422
  e.code;      // "refused": stable, for programs
  e.message;   // says what to change
  e.rateLimit; // { limit, remaining, reset, retryAfter }: reset and retryAfter in seconds, null when the header is absent
}
```

Codes: `invalid_json`, `invalid_parameter`, `invalid_cursor`, `invalid_key`, `key_required`, `scope_required`, `forbidden`, `not_found`, `method_not_allowed`, `conflict`, `idempotency_in_progress`, `idempotency_key_reused`, `too_large`, `refused`, `rate_limited`, `internal`. An answer that is not the API's JSON, such as a proxy's error page, has the code `unknown`.

## Retries

A call is tried again, up to `maxRetries` times, after a 429, a 5xx or a network failure, but only when a repeat cannot change anything twice: `GET`, `PUT`, `DELETE`, and a `POST` given an `idempotencyKey`. It waits for the time in `Retry-After`, or 0.5 then 1 seconds without one. If `Retry-After` asks for more than 60 seconds the error is thrown at once, with the wait in `error.rateLimit.retryAfter`.

`PATCH` calls and `POST` calls without an `idempotencyKey` are never retried. An idempotency key only has an effect when the client has an API key.

Limits: 30 requests a minute per address without a key, 120 a minute per key with one.

## License

MIT
