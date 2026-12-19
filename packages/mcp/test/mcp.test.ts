import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { faqInput, productInput } from '../src/product-input.js';
import { TOOLS, VERSION, createServer } from '../src/server.js';

interface Call { url: URL; method: string; headers: Record<string, string>; body: unknown }
type Answer = { status?: number; body?: unknown; headers?: Record<string, string> };

/** A fetch that answers from a queue and records what it was asked. Nothing leaves the process. */
function stub(...answers: Answer[]) {
  const calls: Call[] = [];
  const fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: new URL(String(input)), method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const a = answers.shift();
    if (!a) throw new Error('The test made more requests than it has answers for');
    return new Response(JSON.stringify(a.body ?? {}), { status: a.status ?? 200, headers: a.headers ?? {} });
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

/** A client talking to the server in this process. */
async function connect(apiKey?: string, ...answers: Answer[]) {
  const s = stub(...answers), [here, there] = InMemoryTransport.createLinkedPair();
  await createServer({ apiKey, fetch: s.fetch }).connect(there);
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(here);
  return { client, calls: s.calls };
}
const text = (result: { content?: unknown }): string => (result.content as { text: string }[])[0]!.text;
const READ = ['search_products', 'get_product', 'list_launches', 'list_categories', 'get_alternatives', 'compare_products', 'list_mcp_servers', 'list_clis', 'list_apis'];
const KEYED = ['list_my_products', 'create_draft', 'update_draft', 'set_tags', 'set_faq', 'set_intro', 'vote'];

test('without a key it lists the read tools only, all marked read-only', async () => {
  const { client, calls } = await connect();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), READ);
  assert.ok(tools.every((t) => t.annotations?.readOnlyHint === true && t.annotations.openWorldHint === false));
  assert.deepEqual((await client.listPrompts()).prompts.map((p) => p.name), ['find_alternative']);
  const refused = await client.callTool({ name: 'vote', arguments: { slug: 'acme' } }).catch((e: unknown) => e);
  assert.ok(refused instanceof Error || (refused as { isError?: boolean }).isError === true);
  assert.equal(calls.length, 0);
});

test('with a key it adds the tools for your own listings, and sends each schema as written', async () => {
  const { client } = await connect('sr_live_test');
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), [...READ, ...KEYED]);
  for (const [i, t] of tools.entries()) assert.deepEqual([t.title, t.description, t.inputSchema], [TOOLS[i]!.title, TOOLS[i]!.description, TOOLS[i]!.inputSchema], t.name);
  const hint = (name: string) => tools.find((t) => t.name === name)!.annotations!;
  assert.equal(hint('list_my_products').readOnlyHint, true);
  assert.deepEqual(hint('create_draft'), { readOnlyHint: false, openWorldHint: false, destructiveHint: false });
  assert.deepEqual(hint('vote'), { readOnlyHint: false, openWorldHint: false, destructiveHint: false, idempotentHint: true });
  assert.deepEqual((await client.listPrompts()).prompts.map((p) => p.name), ['find_alternative', 'draft_listing']);
});

test('the listing fields match the API description, and the versions agree', () => {
  const schemas = (JSON.parse(readFileSync('../../openapi.json', 'utf8')) as { components: { schemas: Record<string, { properties: Record<string, unknown> }> } }).components.schemas;
  assert.deepEqual(productInput, schemas.ProductInput!.properties);
  assert.deepEqual(faqInput, schemas.Product!.properties.faq);
  const registry = JSON.parse(readFileSync('server.json', 'utf8')) as { version: string; packages: { version: string }[] };
  assert.deepEqual([registry.version, registry.packages[0]!.version, (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version], [VERSION, VERSION, VERSION]);
});

test('search_products turns its arguments into the API query and returns the page', async () => {
  const page = { data: [{ slug: 'acme', name: 'Acme' }], next_cursor: null };
  const { client, calls } = await connect(undefined, { body: page });
  const result = await client.callTool({ name: 'search_products', arguments: { q: 'crm tool', has: 'mcp', limit: 5 } });
  assert.equal(calls[0]!.url.href, 'https://saasrectory.com/api/v1/products?q=crm+tool&has=mcp&limit=5');
  assert.equal(calls[0]!.headers.authorization, undefined);
  assert.deepEqual([result.isError, result.structuredContent, JSON.parse(text(result))], [false, page, page]);
});

test('vote sends the key, and remove takes the vote back', async () => {
  const { client, calls } = await connect('sr_live_test', { body: { slug: 'acme', voted: true, votes: 8 } }, { body: { slug: 'acme', voted: false, votes: 7 } });
  assert.deepEqual((await client.callTool({ name: 'vote', arguments: { slug: 'acme' } })).structuredContent, { slug: 'acme', voted: true, votes: 8 });
  await client.callTool({ name: 'vote', arguments: { slug: 'acme', remove: true } });
  assert.deepEqual(calls.map((c) => [c.method, c.url.pathname, c.headers.authorization]), [['POST', '/api/v1/products/acme/vote', 'Bearer sr_live_test'], ['DELETE', '/api/v1/products/acme/vote', 'Bearer sr_live_test']]);
});

test('compare_products asks for each product once and leaves out a draft', async () => {
  const { client, calls } = await connect('sr_live_test', { body: { slug: 'a' } }, { body: { slug: 'b' } }, { body: { slug: 'a' } }, { body: { slug: 'mine', state: 'draft' } });
  assert.deepEqual((await client.callTool({ name: 'compare_products', arguments: { slugs: ['a', 'b', 'a'] } })).structuredContent, { data: [{ slug: 'a' }, { slug: 'b' }] });
  const result = await client.callTool({ name: 'compare_products', arguments: { slugs: ['a', 'mine'] } });
  assert.deepEqual([result.isError, text(result)], [true, 'Product "mine" not found']);
  assert.equal(calls.length, 4);
});

test('an API error becomes an isError result with the API\'s message', async () => {
  const { client } = await connect('sr_live_test',
    { status: 404, body: { error: { code: 'not_found', message: 'Product not found' } } },
    { status: 422, body: { error: { code: 'refused', message: 'We can\'t publish that tag. It names a banned word.' } } },
    { status: 429, body: { error: { code: 'rate_limited', message: 'Too many requests.' } }, headers: { 'retry-after': '120' } });
  const missing = await client.callTool({ name: 'get_product', arguments: { slug: 'nope' } });
  assert.deepEqual([missing.isError, text(missing), missing.structuredContent], [true, 'Product not found', undefined]);
  assert.equal(text(await client.callTool({ name: 'set_tags', arguments: { slug: 'acme', tags: ['x'] } })), 'We can\'t publish that tag. It names a banned word.');
  const limited = await client.callTool({ name: 'list_categories', arguments: {} });
  assert.deepEqual([limited.isError, text(limited)], [true, 'Too many requests. Try again in 120 seconds.']);
});

test('arguments outside a tool\'s schema never reach the API', async () => {
  const { client, calls } = await connect();
  const result = await client.callTool({ name: 'search_products', arguments: { sort: 'loudest' } }).catch(() => ({ isError: true }));
  assert.equal(result.isError, true);
  assert.equal(calls.length, 0);
});

test('a prompt fills in its argument', async () => {
  const { client } = await connect();
  const { messages } = await client.getPrompt({ name: 'find_alternative', arguments: { product: 'Intercom' } });
  assert.match((messages[0]!.content as { text: string }).text, /^Find me an alternative to Intercom on Saasrectory\.\n\n1\. Call get_alternatives/);
});
