# Webhooks

A webhook is an address of yours that Saasrectory sends a signed `POST` to when something happens to one of your listings. You can have up to 5.

## Add one

On the site at <https://saasrectory.com/me/api>, or with a key that has the write scope:

```sh
curl -X POST https://saasrectory.com/api/v1/webhooks \
  -H "Authorization: Bearer $SAASRECTORY_API_KEY" -H "Content-Type: application/json" \
  -d '{"url":"https://acme.example/hooks/saasrectory","events":["review.created","product.launched"]}'
```

The answer carries the signing `secret`. It is shown only then, and again after you rotate it. The address must be public `https`.

## Events

| Event | When |
| --- | --- |
| `product.submitted` | You sent a listing for review |
| `product.approved` | It was approved and has its day |
| `product.rejected` | A moderator sent it back with a reason |
| `product.launched` | It went live |
| `product.updated` | Its details changed |
| `review.created` | Someone reviewed it |
| `comment.created` | Someone commented on it |
| `vote.milestone` | It reached 1, 10, 25, 50, 100, 250, 500 or 1,000 upvotes, and so on |
| `badge.verified` | The badge was found on your site |
| `badge.lapsed` | The badge stayed missing and the listing was hidden |
| `payment.received` | A paid plan was paid for |
| `endpoint.down` | Its MCP server or API failed two uptime checks in a row |
| `endpoint.recovered` | It answered again |
| `ping` | You asked for a test delivery |

## What arrives

```json
{
  "id": "evt_...",
  "type": "review.created",
  "created": 1766102400,
  "data": { "product": { "slug": "acme", "name": "Acme", "status": "approved", "url": "https://acme.example" } }
}
```

`data` always has `product`, plus whatever the event is about. `created` is in Unix seconds.

## Check the signature

Every delivery has a `Saasrectory-Signature` header:

```
t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body" with your secret>
```

Compute the same HMAC over the timestamp, a dot and the body exactly as it arrived, compare in constant time, and refuse a timestamp more than 5 minutes old. The SDK does this:

```ts
import { verifyWebhook } from '@saasrectory/sdk';

export async function POST(request: Request): Promise<Response> {
  const event = await verifyWebhook(await request.text(), request.headers.get('Saasrectory-Signature'), process.env.SAASRECTORY_WEBHOOK_SECRET!);
  if (!event) return new Response('Bad signature', { status: 400 });
  // handle event.type
  return new Response(null, { status: 204 });
}
```

Without the SDK, in Node:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function verify(body, header, secret) {
  const parts = Object.fromEntries(String(header).split(',').map((p) => p.split('=')));
  if (!parts.t || !parts.v1 || Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
  const want = createHmac('sha256', secret).update(`${parts.t}.${body}`).digest();
  const got = Buffer.from(parts.v1, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
```

## Answering and retries

Answer 2xx within 5 seconds. Anything else is tried again: 6 tries over about a day. A delivery can arrive twice, so use `id` to ignore one you have already handled.

`GET /webhooks/{id}/deliveries` lists the latest 200 deliveries with their status, and `POST /webhooks/{id}/test` sends a `ping` now. See the [API reference](api.md#webhooks).
