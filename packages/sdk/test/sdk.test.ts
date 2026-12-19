import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { Saasrectory, SaasrectoryError, verifyWebhook } from '../src/index.js';

interface Call { url: URL; method: string; headers: Record<string, string>; body: unknown }
type Answer = { status?: number; body?: unknown; headers?: Record<string, string> } | Error;

/** A fetch that answers from a queue and records what it was asked. Nothing leaves the process. */
function stub(...answers: Answer[]) {
  const calls: Call[] = [];
  const fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: new URL(String(input)), method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const a = answers.shift();
    if (!a) throw new Error('The test made more requests than it has answers for');
    if (a instanceof Error) throw a;
    const status = a.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(a.body ?? {}), { status, headers: a.headers ?? {} });
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}
const failure = (status: number, code: string, headers: Record<string, string> = {}): Answer => ({ status, body: { error: { code, message: `it was ${code}` } }, headers });

test('sends the key as a bearer token, and nothing without one', async () => {
  const withKey = stub({ body: { handle: 'ada' } });
  assert.deepEqual(await new Saasrectory({ apiKey: 'sr_live_test', fetch: withKey.fetch }).me.get(), { handle: 'ada' });
  assert.equal(withKey.calls[0]!.headers.authorization, 'Bearer sr_live_test');
  assert.equal(withKey.calls[0]!.url.href, 'https://saasrectory.com/api/v1/me');

  const anonymous = stub({ body: { data: [] } });
  await new Saasrectory({ fetch: anonymous.fetch, baseUrl: 'https://example.test/api/v1/' }).categories.list();
  assert.equal(anonymous.calls[0]!.headers.authorization, undefined);
  assert.equal(anonymous.calls[0]!.url.href, 'https://example.test/api/v1/categories');
});

test('builds the query, the path and the body', async () => {
  const s = stub({ body: { data: [], next_cursor: null } }, { status: 201, body: { slug: 'acme' } }, { body: { tags: ['crm'] } }, { status: 204 });
  const client = new Saasrectory({ apiKey: 'k', fetch: s.fetch });
  await client.products.list({ q: 'crm tool', has: 'mcp', limit: 5 });
  assert.equal(s.calls[0]!.url.search, '?q=crm+tool&has=mcp&limit=5');
  await client.products.create({ name: 'Acme', tagline: 'A tool for testing', url: 'https://acme.test', category: 'AI', pricing: 'Free' }, { idempotencyKey: 'abc' });
  assert.deepEqual([s.calls[1]!.method, s.calls[1]!.headers['idempotency-key'], (s.calls[1]!.body as { name: string }).name], ['POST', 'abc', 'Acme']);
  await client.products.setTags('a/b', ['crm']);
  assert.deepEqual([s.calls[2]!.method, s.calls[2]!.url.pathname, s.calls[2]!.body], ['PUT', '/api/v1/products/a%2Fb/tags', { tags: ['crm'] }]);
  assert.equal(await client.webhooks.delete(3), undefined);
  assert.deepEqual([s.calls[3]!.method, s.calls[3]!.url.pathname], ['DELETE', '/api/v1/webhooks/3']);
});

test('iterates over every page, passing the cursor on', async () => {
  const s = stub({ body: { data: [{ slug: 'a' }, { slug: 'b' }], next_cursor: 'c1' } }, { body: { data: [{ slug: 'c' }], next_cursor: null } });
  const slugs: string[] = [];
  for await (const p of new Saasrectory({ fetch: s.fetch }).products.iterate({ category: 'AI', limit: 2 })) slugs.push(p.slug);
  assert.deepEqual(slugs, ['a', 'b', 'c']);
  assert.deepEqual(s.calls.map((c) => c.url.search), ['?category=AI&limit=2', '?category=AI&limit=2&cursor=c1']);
});

test('maps an error answer to SaasrectoryError with code, status and rate-limit headers', async () => {
  const s = stub(failure(404, 'not_found', { 'RateLimit-Limit': '30', 'RateLimit-Remaining': '29', 'RateLimit-Reset': '41' }), { status: 502, body: 'bad gateway' });
  const client = new Saasrectory({ fetch: s.fetch, maxRetries: 0 });
  await assert.rejects(client.products.get('nope'), (e: unknown) => {
    assert.ok(e instanceof SaasrectoryError);
    assert.deepEqual([e.status, e.code, e.message, e.rateLimit], [404, 'not_found', 'it was not_found', { limit: 30, remaining: 29, reset: 41, retryAfter: null }]);
    return true;
  });
  await assert.rejects(client.tags.list(), (e: unknown) => e instanceof SaasrectoryError && e.status === 502 && e.code === 'unknown');
});

test('retries idempotent calls on 429, 5xx and network failures, honouring Retry-After', async () => {
  const s = stub(failure(429, 'rate_limited', { 'Retry-After': '1' }), failure(503, 'internal', { 'Retry-After': '0' }), { body: { data: [] } });
  const started = Date.now();
  assert.deepEqual(await new Saasrectory({ fetch: s.fetch }).tags.list(), { data: [] });
  assert.equal(s.calls.length, 3);
  assert.ok(Date.now() - started >= 950, 'waited the second Retry-After asked for');

  const net = stub(new TypeError('fetch failed'), { body: { slug: 'a', voted: false, votes: 1 } });
  assert.equal((await new Saasrectory({ apiKey: 'k', fetch: net.fetch }).products.unvote('a')).voted, false);

  const keyed = stub(failure(500, 'internal', { 'Retry-After': '0' }), { status: 201, body: { id: 1 } });
  await new Saasrectory({ apiKey: 'k', fetch: keyed.fetch }).reviews.create('a', { rating: 5, body: 'Twenty characters or more.' }, { idempotencyKey: 'r1' });
  assert.equal(keyed.calls.length, 2);
});

test('does not retry what could change something twice, a 4xx, or past the bound', async () => {
  const post = stub(failure(500, 'internal'));
  await assert.rejects(new Saasrectory({ apiKey: 'k', fetch: post.fetch }).reviews.create('a', { rating: 5, body: 'Twenty characters or more.' }), SaasrectoryError);
  assert.equal(post.calls.length, 1);

  const patch = stub(failure(503, 'internal'));
  await assert.rejects(new Saasrectory({ apiKey: 'k', fetch: patch.fetch }).webhooks.update(1, { rotate_secret: true }), SaasrectoryError);
  assert.equal(patch.calls.length, 1);

  const refused = stub(failure(422, 'refused'));
  await assert.rejects(new Saasrectory({ fetch: refused.fetch }).products.list(), SaasrectoryError);
  assert.equal(refused.calls.length, 1);

  const long = stub(failure(429, 'rate_limited', { 'Retry-After': '3600' }));
  await assert.rejects(new Saasrectory({ fetch: long.fetch }).products.list(), (e: unknown) => e instanceof SaasrectoryError && e.rateLimit.retryAfter === 3600);
  assert.equal(long.calls.length, 1);

  const always = stub(...Array.from({ length: 5 }, () => failure(503, 'internal', { 'Retry-After': '0' })));
  await assert.rejects(new Saasrectory({ fetch: always.fetch }).products.list(), SaasrectoryError);
  assert.equal(always.calls.length, 3, 'the first try plus maxRetries');
});

// Signed here with node:crypto, the way the server does it, so the Web Crypto verifier is checked against a second implementation.
const sign = (secret: string, body: string, t = Math.floor(Date.now() / 1000)): string => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

test('verifyWebhook accepts a good signature and returns the event', async () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'product.launched', created: 1, data: { product: { slug: 'acme' } } });
  assert.equal((await verifyWebhook(body, sign('whsec', body), 'whsec'))?.type, 'product.launched');
});

test('verifyWebhook rejects a tampered body, a wrong secret, a stale or malformed header', async () => {
  const body = '{"id":"evt_1","type":"ping","created":1,"data":{}}', now = Math.floor(Date.now() / 1000);
  assert.equal(await verifyWebhook(body.replace('ping', 'payment.received'), sign('whsec', body), 'whsec'), null, 'tampered body');
  assert.equal(await verifyWebhook(body, sign('other', body), 'whsec'), null, 'wrong secret');
  assert.equal(await verifyWebhook(body, sign('whsec', body, now - 301), 'whsec'), null, 'stale');
  assert.equal((await verifyWebhook(body, sign('whsec', body, now - 301), 'whsec', 600))?.id, 'evt_1', 'inside a wider tolerance');
  assert.equal(await verifyWebhook(body, sign('whsec', body, now - 30), 'whsec', 10), null, 'outside a narrower tolerance');
  // A stale signature with its timestamp rewritten to now: the time is part of what is signed.
  assert.equal(await verifyWebhook(body, sign('whsec', body, now - 900).replace(/t=\d+/, `t=${now}`), 'whsec'), null, 'rewritten timestamp');
  for (const header of [null, undefined, '', 'v1=abc', `t=${now}`, `t=${now},v1=zz`, 'garbage']) assert.equal(await verifyWebhook(body, header, 'whsec'), null);
  assert.equal(await verifyWebhook(body, sign('', body), ''), null, 'empty secret');
});
