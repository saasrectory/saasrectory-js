import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { McpAddOn } from '@saasrectory/sdk';
import { COMMANDS, EXIT, VERSION, run, type Io } from '../src/cli.js';
import { badgeEmbeds, mcpInstalls } from '../src/snippets.js';

interface Call { url: URL; method: string; headers: Record<string, string>; body: unknown }
type Answer = { status?: number; body?: unknown; headers?: Record<string, string>; text?: string };

/** Runs the CLI with nothing real behind it: a fetch that answers from a queue, captured output, and an empty config folder. */
async function cli(argv: string[], answers: Answer[] = [], over: Partial<Io> = {}) {
  const calls: Call[] = [], out: string[] = [], err: string[] = [];
  const fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: new URL(String(input)), method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const a = answers.shift();
    if (!a) throw new Error('The test made more requests than it has answers for');
    return new Response(a.status === 204 ? null : a.text ?? JSON.stringify(a.body ?? {}), { status: a.status ?? 200, headers: a.headers ?? {} });
  }) as typeof globalThis.fetch;
  const io: Partial<Io> = {
    env: { XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), 'saasrectory-cli-')) }, fetch, out: (t) => { out.push(t); }, err: (t) => { err.push(t); },
    stdoutIsTTY: false, stdinIsTTY: false, readStdin: () => { throw new Error('The test did not expect standard input to be read'); }, askSecret: () => { throw new Error('The test did not expect a prompt'); }, ...over,
  };
  const exit = await run(argv, io);
  return { exit, calls, out: out.join('\n'), err: err.join('\n'), env: io.env! };
}
const KEY = { SAASRECTORY_API_KEY: 'sr_live_test' };
const product = { slug: 'acme', name: 'Acme', tagline: 'Invoices that send themselves', category: 'Finance', pricing: 'Freemium', votes: 12, rating: 4.5 };

test('usage mistakes exit 2 and make no request', async () => {
  for (const argv of [['nope'], ['search', '--nope'], ['show'], ['show', 'a', 'b'], ['show', 'Not A Slug'], ['webhooks'], ['search', '--limit', '500'], ['badge', 'acme', '--kind', 'gold'], ['mcp', 'install', 'acme', '--client', 'emacs']]) {
    const r = await cli(argv);
    assert.deepEqual([argv.join(' '), r.exit, r.calls.length, r.out], [argv.join(' '), EXIT.usage, 0, '']);
    assert.match(r.err, /^Error: /);
  }
  assert.match((await cli(['webhooks'])).err, /webhooks list, webhooks add/);
  assert.equal((await cli(['webhooks', 'remove', 'x'], [], { env: KEY })).exit, EXIT.usage);
  assert.deepEqual(JSON.parse((await cli(['show', '--json'])).err), { error: { code: 'usage', message: 'Usage: saasrectory show <slug>' } });
});

test('help covers every command, and the version matches package.json', async () => {
  const top = await cli(['--help']);
  assert.equal(top.exit, 0);
  for (const [name, cmd] of Object.entries(COMMANDS)) {
    assert.ok(top.out.includes(`  ${cmd.usage}`), `${name} is missing from --help`);
    const own = await cli([...name.split(' '), '--help']);
    assert.ok(own.exit === 0 && own.out.includes(`Usage: saasrectory ${cmd.usage}`) && own.out.includes('Examples:') && own.calls.length === 0, `${name} --help`);
    assert.ok(cmd.examples.length > 0 && cmd.examples.every((e) => e.includes(`saasrectory ${name}`)), `${name} needs an example`);
  }
  assert.equal((await cli(['help', 'draft', 'create'])).out, (await cli(['draft', 'create', '--help'])).out);
  assert.equal((await cli(['--version'])).out, VERSION);
  assert.equal(VERSION, (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version);
});

test('login stores the key where only the user can read it and never prints it', async () => {
  const noTty = await cli(['login']);
  assert.deepEqual([noTty.exit, noTty.calls.length], [EXIT.usage, 0]);

  const me = { handle: 'ada', profile_url: 'https://saasrectory.com/u/ada', xp: 40, level: 2, level_name: 'Scout', scopes: ['read', 'write'] };
  const r = await cli(['login', '--with-token'], [{ body: me }], { readStdin: () => 'sr_live_secret123\n' });
  const file = join(r.env.XDG_CONFIG_HOME!, 'saasrectory', 'config.json');
  assert.equal(r.exit, 0);
  assert.equal(r.calls[0]!.headers.authorization, 'Bearer sr_live_secret123');
  assert.ok(!(r.out + r.err).includes('sr_live_secret123'));
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { api_key: 'sr_live_secret123' });
  if (process.platform !== 'win32') {
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.equal(statSync(join(file, '..')).mode & 0o777, 0o700);
    // A file that was already there and readable by others is tightened too.
    writeFileSync(file, '{}', { mode: 0o644 });
    await cli(['login', '--with-token'], [{ body: me }], { env: r.env, readStdin: () => 'sr_live_secret123' });
    assert.equal(statSync(file).mode & 0o777, 0o600);
  }

  const who = await cli(['whoami', '--json'], [{ body: me }], { env: r.env });
  assert.equal(who.calls[0]!.headers.authorization, 'Bearer sr_live_secret123');
  assert.deepEqual(JSON.parse(who.out), { ...me, key_source: 'file' });
  assert.ok(!who.out.includes('sr_live_secret123'));
  // The environment wins over the file.
  assert.equal((await cli(['whoami'], [{ body: me }], { env: { ...r.env, SAASRECTORY_API_KEY: 'sr_live_env' } })).calls[0]!.headers.authorization, 'Bearer sr_live_env');

  assert.equal(JSON.parse((await cli(['logout', '--json'], [], { env: r.env })).out).removed, true);
  const after = await cli(['whoami'], [], { env: r.env });
  assert.deepEqual([after.exit, after.calls.length], [EXIT.auth, 0]);

  // A key the API refuses is not stored.
  const bad = await cli(['login', '--with-token'], [{ status: 401, body: { error: { code: 'invalid_key', message: 'That key is not valid.' } } }], { readStdin: () => 'sr_live_wrong' });
  assert.equal(bad.exit, EXIT.auth);
  assert.throws(() => readFileSync(join(bad.env.XDG_CONFIG_HOME!, 'saasrectory', 'config.json')));
});

test('search, end to end: filters become the query, the answer becomes a table or JSON', async () => {
  const page = { data: [product], next_cursor: 'c2' };
  const human = await cli(['search', 'invoice tool', '--category', 'Finance', '--has', 'api', '--limit', '5'], [{ body: page }]);
  assert.equal(human.calls[0]!.url.href, 'https://saasrectory.com/api/v1/products?q=invoice+tool&category=Finance&has=api&limit=5');
  assert.equal(human.calls[0]!.headers.authorization, undefined);
  assert.equal(human.out, [
    'SLUG  NAME  CATEGORY  PRICING   VOTES  RATING  TAGLINE',
    'acme  Acme  Finance   Freemium  12     4.5     Invoices that send themselves',
    '', 'More: add --cursor c2',
  ].join('\n'));

  const json = await cli(['search', '--json', '--cursor', 'c2'], [{ body: page }]);
  assert.equal(json.calls[0]!.url.search, '?cursor=c2');
  assert.deepEqual(JSON.parse(json.out), page);

  // Colour only on a terminal, and never with NO_COLOR.
  assert.ok((await cli(['search'], [{ body: page }], { stdoutIsTTY: true })).out.includes('\x1b['));
  assert.ok(!(await cli(['search'], [{ body: page }], { stdoutIsTTY: true, env: { NO_COLOR: '1' } })).out.includes('\x1b['));
});

test('draft create, end to end: says what is missing before sending, then posts the draft', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'saasrectory-cli-')), file = join(dir, 'listing.json');
  writeFileSync(file, JSON.stringify({ name: 'Acme', tagline: 'Invoices that send themselves', url: 'https://acme.test', tags: ['invoicing'] }));

  const noKey = await cli(['draft', 'create', '--file', file]);
  assert.deepEqual([noKey.exit, noKey.calls.length], [EXIT.auth, 0]);

  const short = await cli(['draft', 'create', '--file', file, '--json'], [], { env: KEY });
  assert.deepEqual([short.exit, short.calls.length, short.out], [EXIT.usage, 0, '']);
  const error = (JSON.parse(short.err) as { error: { code: string; missing: string[]; draft: { name: string } } }).error;
  assert.deepEqual([error.code, error.missing, error.draft.name], ['missing_fields', ['category', 'pricing'], 'Acme']);

  const own = { ...product, state: 'draft', manage_url: 'https://saasrectory.com/launch/acme', description: '', tags: ['invoicing'], platforms: [], logo_url: null, screenshots: [], faq: [] };
  const made = await cli(['draft', 'create', '--file', file, '--category', 'Finance', '--pricing', 'Freemium'], [{ status: 201, body: own }], { env: KEY });
  assert.equal(made.exit, 0);
  const call = made.calls[0]!;
  assert.deepEqual([call.method, call.url.pathname, call.headers.authorization], ['POST', '/api/v1/products', 'Bearer sr_live_test']);
  assert.match(call.headers['idempotency-key']!, /^[0-9a-f-]{36}$/);
  assert.deepEqual(call.body, { name: 'Acme', tagline: 'Invoices that send themselves', url: 'https://acme.test', tags: ['invoicing'], category: 'Finance', pricing: 'Freemium' });
  assert.equal(made.out, 'Created draft acme (draft).\nStill empty: description, platforms, logo, screenshots, faq.\nPick a plan, add pictures and submit it at https://saasrectory.com/launch/acme');

  // --from-url reads the page's own title and description; the file and the flags win over it.
  const html = '<html><head><title>Acme &amp; Co | Invoices that send themselves</title><meta name="description" content="Bill clients without lifting a finger. More text."></head></html>';
  const scraped = await cli(['draft', 'create', '--from-url', 'https://acme.test', '--json'], [{ text: html }], { env: KEY });
  assert.equal(scraped.exit, EXIT.usage);
  assert.deepEqual((JSON.parse(scraped.err) as { error: unknown }).error, {
    code: 'missing_fields', message: 'Not sent. The draft still needs: category, pricing. Add them to the file or pass --category, --pricing', missing: ['category', 'pricing'],
    draft: { url: 'https://acme.test/', name: 'Acme & Co', tagline: 'Invoices that send themselves', description: 'Bill clients without lifting a finger. More text.' },
  });
});

test('API errors map to their own exit codes', async () => {
  const failure = (status: number, code: string, headers: Record<string, string> = {}): Answer => ({ status, body: { error: { code, message: `it was ${code}` } }, headers });
  for (const [answer, exit] of [[failure(404, 'not_found'), EXIT.notFound], [failure(401, 'invalid_key'), EXIT.auth], [failure(403, 'scope_required'), EXIT.auth], [failure(429, 'rate_limited', { 'Retry-After': '120' }), EXIT.rateLimited], [failure(400, 'invalid_parameter'), EXIT.usage], [failure(422, 'refused'), EXIT.failed]] as const) {
    const r = await cli(['show', 'acme', '--json'], [answer]);
    assert.deepEqual([r.exit, r.out], [exit, '']);
    assert.equal((JSON.parse(r.err) as { error: { code: string; status: number } }).error.status, answer.status);
  }
  assert.match((await cli(['show', 'acme'], [failure(429, 'rate_limited', { 'Retry-After': '120' })])).err, /^Error: it was rate_limited Try again in 120 seconds\.$/);
  const down = await cli(['webhooks', 'test', '3', '--json'], [{ body: { delivered: false, status: 500, error: 'The endpoint answered 500' } }], { env: KEY });
  assert.deepEqual([down.exit, (JSON.parse(down.out) as { delivered: boolean }).delivered], [EXIT.failed, false]);
});

test('writes send what the API expects', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'saasrectory-cli-')), faq = [{ q: 'Is there a free plan?', a: 'Yes.' }];
  writeFileSync(join(dir, 'faq.json'), JSON.stringify(faq));
  const tags = await cli(['tags', 'set', 'acme', 'crm, open-source'], [{ body: { tags: ['crm', 'open-source'] } }], { env: KEY });
  assert.deepEqual([tags.calls[0]!.method, tags.calls[0]!.url.pathname, tags.calls[0]!.body, tags.out], ['PUT', '/api/v1/products/acme/tags', { tags: ['crm', 'open-source'] }, 'Tags of acme: crm, open-source']);
  const saved = await cli(['faq', 'set', 'acme', '--file', join(dir, 'faq.json')], [{ body: { faq } }], { env: KEY });
  assert.deepEqual([saved.calls[0]!.url.pathname, saved.calls[0]!.body], ['/api/v1/products/acme/faq', { faq }]);
  const piped = await cli(['connect', 'set', 'acme', '--file', '-'], [{ body: { connect: { cli: { bin: 'acme' } } } }], { env: KEY, readStdin: () => '{"cli":{"bin":"acme","installs":[{"via":"npm","id":"acme"}]}}' });
  assert.deepEqual([piped.calls[0]!.url.pathname, piped.calls[0]!.body, piped.out], ['/api/v1/products/acme/connect', { cli: { bin: 'acme', installs: [{ via: 'npm', id: 'acme' }] } }, 'Add-ons of acme: cli']);
  const hook = await cli(['webhooks', 'add', 'https://acme.test/hook', '--events', 'product.approved,review.created'], [{ status: 201, body: { id: 3, url: 'https://acme.test/hook', events: ['product.approved', 'review.created'], secret: 'whsec_test' } }], { env: KEY });
  assert.deepEqual(hook.calls[0]!.body, { url: 'https://acme.test/hook', events: ['product.approved', 'review.created'] });
  assert.ok(hook.out.includes('whsec_test'));
  assert.equal((await cli(['unvote', 'acme'], [{ body: { slug: 'acme', voted: false, votes: 1 } }], { env: KEY })).calls[0]!.method, 'DELETE');
  assert.equal((await cli(['webhooks', 'remove', '3'], [{ status: 204 }], { env: KEY })).out, 'Removed webhook 3.');
});

test('badge prints the site\'s snippets without touching the network', async () => {
  assert.deepEqual(badgeEmbeds('acme', 'upvotes', true), {
    html: '<a href="https://saasrectory.com/p/acme" target="_blank" rel="noopener"><img src="https://saasrectory.com/badge/acme?type=upvotes&theme=dark" alt="Upvote us on Saasrectory" width="244" height="54" /></a>',
    markdown: '[![Upvote us on Saasrectory](https://saasrectory.com/badge/acme?type=upvotes&theme=dark)](https://saasrectory.com/p/acme)',
    js: '<a href="https://saasrectory.com/p/acme" data-saasrectory-badge="upvotes" data-theme="dark">Upvote us on Saasrectory</a><script async src="https://saasrectory.com/badge/embed.js"></script>',
    jsx: '<a href="https://saasrectory.com/p/acme" target="_blank" rel="noopener"><img src="https://saasrectory.com/badge/acme?type=upvotes&theme=dark" alt="Upvote us on Saasrectory" width={244} height={54} /></a>',
    url: 'https://saasrectory.com/badge/acme?type=upvotes&theme=dark',
  });
  const md = await cli(['badge', 'acme', '--format', 'markdown']);
  assert.deepEqual([md.exit, md.calls.length, md.out], [0, 0, '[![Featured on Saasrectory](https://saasrectory.com/badge/acme?type=featured)](https://saasrectory.com/p/acme)']);
  assert.equal((await cli(['badge', 'acme', '--kind', 'day', '--format', 'image'])).out, 'https://saasrectory.com/badge/acme?type=day');
  const listed = await cli(['badge', 'acme', '--list', '--json'], [{ body: { slug: 'acme', data: [] } }]);
  assert.equal(listed.calls[0]!.url.pathname, '/api/v1/badges/acme');
});

test('mcp install prints the setup for one client, or says the listing has no server', async () => {
  const mcp: McpAddOn = { name: 'acme', url: 'https://mcp.acme.test/mcp', transport: 'streamable-http', auth: 'api-key', header: 'X-API-Key', runner: 'npx', pkg: '@acme/mcp', args: ['--stdio'], env: ['ACME_API_KEY'] };
  const all = mcpInstalls(mcp, 'acme');
  assert.deepEqual(all.map((i) => `${i.group} ${i.client}`), ['Remote claude-code', 'Remote cursor', 'Remote vscode', 'Remote other', 'Local claude-code', 'Local claude-desktop', 'Local cursor', 'Local vscode', 'Local other']);
  assert.equal(all[0]!.code, 'claude mcp add --transport http acme https://mcp.acme.test/mcp --header "X-API-Key: YOUR_API_KEY"');
  assert.equal(all[4]!.code, 'claude mcp add --env ACME_API_KEY=YOUR_ACME_API_KEY --transport stdio acme -- npx -y @acme/mcp --stdio');
  assert.deepEqual(JSON.parse(all[7]!.code), { servers: { acme: { type: 'stdio', command: 'npx', args: ['-y', '@acme/mcp', '--stdio'], env: { ACME_API_KEY: 'YOUR_ACME_API_KEY' } } } });
  assert.deepEqual(JSON.parse(mcpInstalls({ pkg: 'acme/mcp', runner: 'docker', env: ['TOKEN'] }, 'acme')[1]!.code), { mcpServers: { acme: { command: 'docker', args: ['run', '-i', '--rm', '-e', 'TOKEN', 'acme/mcp'], env: { TOKEN: 'YOUR_TOKEN' } } } });

  const one = await cli(['mcp', 'install', 'acme', '--client', 'cursor', '--json'], [{ body: { ...product, connect: { mcp: { name: 'acme', url: mcp.url, auth: 'none' } } } }]);
  assert.equal(one.calls[0]!.url.pathname, '/api/v1/products/acme');
  assert.deepEqual(JSON.parse(one.out), { slug: 'acme', name: 'Acme', data: [{ group: 'Remote', client: 'cursor', where: '.cursor/mcp.json', code: JSON.stringify({ mcpServers: { acme: { url: mcp.url } } }, null, 2) }] });
  assert.equal((await cli(['mcp', 'install', 'acme'], [{ body: { ...product, connect: {} } }])).exit, EXIT.notFound);
  // The hub list shares the word "mcp" with the installer.
  assert.equal((await cli(['mcp', '--category', 'Finance'], [{ body: { data: [], next_cursor: null } }])).calls[0]!.url.href, 'https://saasrectory.com/api/v1/mcp-servers?category=Finance');
});
