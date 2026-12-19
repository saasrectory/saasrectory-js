# Getting started

## Read without a key

Public reads need nothing:

```sh
curl "https://saasrectory.com/api/v1/products?q=notes&limit=5"
```

Without a key you get 30 requests a minute per address. Every answer says where you stand in `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds).

## Make a key

Sign in at <https://saasrectory.com> and make a key at <https://saasrectory.com/me/api>. A key starts with `sr_live_` and has the `read` scope, or `read` and `write`. It is shown once.

Send it as a bearer token. With a key the limit is 120 requests a minute.

```sh
curl -H "Authorization: Bearer $SAASRECTORY_API_KEY" https://saasrectory.com/api/v1/me
```

Keep the key on a server. The API never reads cookies, and it does not accept writes from a browser page on another site.

## Pick a tool

```sh
npm install @saasrectory/sdk     # JavaScript and TypeScript
npm install -g saasrectory       # the command-line tool
npx -y @saasrectory/mcp          # a local MCP server for an AI assistant
```

```ts
import { Saasrectory } from '@saasrectory/sdk';

const client = new Saasrectory({ apiKey: process.env.SAASRECTORY_API_KEY });
const page = await client.products.list({ q: 'notes', limit: 5 });
for (const product of page.data) console.log(product.name, product.votes);
```

```sh
saasrectory search notes --limit 5
saasrectory show acme --json
```

## Lists and pages

A list answers `{ "data": [...], "next_cursor": "..." }`. Pass `next_cursor` back as `cursor` for the next page; `null` means there is no more. `limit` goes from 1 to 100.

## What a key can change

Only your own listings: their details, tags, questions and answers, long introduction and developer add-ons (MCP server, CLI, API). It can also upvote, review, and manage your webhooks.

Creating a product through the API makes a draft. It goes live only after you pick a plan and a day and verify the badge or pay on the site. The API offers no way around those steps.

## Safe retries

Send `Idempotency-Key` (any string up to 200 characters) on a `POST`. A repeat with the same key within 24 hours gets the first answer back and changes nothing.

## Errors

An error is JSON in the [Error](api.md#error) shape, and the status says what kind: 400 malformed, 401 no key or a bad one, 403 the key lacks the scope or the listing is not yours, 404 not found, 409 already done, 422 the values were refused, 429 too many requests (see `Retry-After`).
