import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import {
  Saasrectory, SaasrectoryError,
  type BadgeType, type Connect, type Faq, type HubParams, type OwnProduct, type Page, type Product, type ProductCreate, type ProductInput, type ProductListParams, type WebhookEventType,
} from '@saasrectory/sdk';
import { configFile, deleteKey, loadKey, saveKey, type Env } from './config.js';
import { BADGES, BADGE_FORMATS, BADGE_KINDS, MCP_CLIENTS, SITE, badgeEmbeds, mcpInstalls, type BadgeFormat, type McpClient } from './snippets.js';

/** Kept equal to package.json by a test. */
export const VERSION = '0.1.0';
export const EXIT = { ok: 0, failed: 1, usage: 2, auth: 3, notFound: 4, rateLimited: 5 } as const;

/** Everything the CLI touches outside itself, so a test can replace it. */
export interface Io {
  env: Env;
  fetch: typeof fetch;
  out(text: string): void;
  err(text: string): void;
  stdoutIsTTY: boolean;
  stdinIsTTY: boolean;
  readStdin(): string;
  /** Asks on the terminal without showing what is typed. */
  askSecret(question: string): Promise<string>;
}

/** A failure with its exit code. `code` is stable and meant for programs. */
class Fail extends Error {
  constructor(readonly exit: number, readonly code: string, message: string, readonly extra: Record<string, unknown> = {}) { super(message); }
}
const usage = (message: string): Fail => new Fail(EXIT.usage, 'usage', message);

type Opts = Record<string, string | boolean | undefined>;
interface Ctx { args: string[]; opts: Opts; io: Io; api: Saasrectory; color: boolean }
interface Result { json: unknown; text: string; exit?: number }
interface Command { usage: string; about: string; opts?: (keyof typeof OPTIONS)[]; auth?: true; examples: string[]; run(c: Ctx): Promise<Result> | Result }

const OPTIONS = {
  category: { help: 'One category, like "Developer Tools". See: saasrectory categories' },
  tag: { help: 'One tag, like open-source. See: saasrectory tags' },
  pricing: { help: 'Free, Freemium, Paid or "Open Source"' },
  platform: { help: 'One platform, like Web, iOS or "Slack app"' },
  has: { help: 'Only listings with this add-on: mcp, cli or api' },
  sort: { help: 'trending (default), new, votes or rating' },
  limit: { help: 'Rows per page, 1 to 100. Default 20' },
  cursor: { help: 'The next_cursor of the page before' },
  day: { help: 'A UTC date like 2026-01-31. Default today' },
  file: { help: 'A JSON file, or - to read standard input' },
  'from-url': { help: 'Start the draft from the title and description of this page' },
  name: { help: 'Product name, 2 to 40 characters' },
  tagline: { help: 'One line, 10 to 80 characters' },
  url: { help: 'The product\'s own address' },
  format: { help: `One of: ${BADGE_FORMATS.join(', ')}. Default html` },
  kind: { help: `One of: ${BADGE_KINDS.join(', ')}. Default featured` },
  dark: { help: 'The badge for dark pages', flag: true },
  list: { help: 'List the kinds the product has earned instead', flag: true },
  events: { help: 'Comma-separated: product.submitted, product.approved, product.rejected, product.launched, product.updated, review.created, comment.created, vote.milestone, badge.verified, badge.lapsed, payment.received, endpoint.down, endpoint.recovered' },
  client: { help: `One of: ${Object.keys(MCP_CLIENTS).join(', ')}. Default all` },
  'with-token': { help: 'Read the key from standard input instead of asking', flag: true },
} satisfies Record<string, { help: string; flag?: true }>;

const str = (c: Ctx, key: keyof typeof OPTIONS): string | undefined => { const v = c.opts[key]; return typeof v === 'string' ? v : undefined; };
/** The named options that were given, as an object to send. */
const given = (c: Ctx, ...keys: (keyof typeof OPTIONS)[]): Record<string, string> => Object.fromEntries(keys.flatMap((k) => { const v = str(c, k); return v === undefined ? [] : [[k, v]]; }));
function paging(c: Ctx): { limit?: number; cursor?: string } {
  const limit = str(c, 'limit'), n = Number(limit);
  if (limit !== undefined && (!Number.isInteger(n) || n < 1 || n > 100)) throw usage('--limit is a number from 1 to 100');
  return { ...(limit !== undefined && { limit: n }), ...given(c, 'cursor') };
}
const slugOf = (v: string | undefined): string => { if (!v || !/^[a-z0-9-]{1,60}$/.test(v)) throw usage(`"${v ?? ''}" is not a slug. A slug is the last part of a listing's address, like acme in ${SITE}/p/acme`); return v; };
const hookId = (v: string | undefined): number => { const n = Number(v); if (!Number.isInteger(n) || n < 1) throw usage('The webhook id is a number, as "saasrectory webhooks list" shows it'); return n; };
const oneOf = <T extends string>(v: string | undefined, name: string, allowed: readonly T[], fallback: T): T => {
  if (v === undefined) return fallback;
  if (!allowed.includes(v as T)) throw usage(`${name} must be one of: ${allowed.join(', ')}`);
  return v as T;
};

function readJson(c: Ctx): unknown {
  const path = str(c, 'file');
  if (path === undefined) throw usage('Pass --file with a JSON file, or --file - to read standard input');
  let text: string;
  try { text = path === '-' ? c.io.readStdin() : readFileSync(path, 'utf8'); } catch { throw usage(`Cannot read ${path}`); }
  try { return JSON.parse(text) as unknown; } catch { throw usage(`${path === '-' ? 'Standard input' : path} is not valid JSON`); }
}
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' };
const decode = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) =>
  (e[0] === '#' ? String.fromCodePoint(e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? all)).replace(/\s+/g, ' ').trim();

// shortcut: reads only the <title> and <meta> tags in the page's own HTML, so a page that builds them with scripts gives nothing. Upgrade when the API can fill a draft from a URL itself.
async function readSite(io: Io, raw: string): Promise<ProductInput> {
  let url: URL;
  try { url = new URL(raw); } catch { throw usage('--from-url takes a full address, like https://acme.com'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw usage('--from-url takes an http or https address');
  let html: string;
  try {
    const res = await io.fetch(url.href, { headers: { accept: 'text/html' }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    html = (await res.text()).slice(0, 500_000);
  } catch (e) { throw new Fail(EXIT.failed, 'fetch_failed', `Could not read ${url.href}: ${e instanceof Error ? e.message : String(e)}`); }
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const key = /\b(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase(), value = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (key && value && !meta.has(key)) meta.set(key, decode(value[1] ?? value[2] ?? ''));
  }
  const [head = '', ...tail] = decode(/<title[^>]*>([^<]*)</i.exec(html)?.[1] ?? '').split(/\s+[|–—·:-]\s+/);
  const description = (meta.get('description') || meta.get('og:description') || '').slice(0, 2000), rest = tail.join(' - ');
  const name = (meta.get('og:site_name') || head).slice(0, 40), tagline = (rest.length >= 10 ? rest : description.split(/(?<=[.!?])\s/)[0] ?? '').slice(0, 80);
  return { url: url.href, ...(name.length >= 2 && { name }), ...(tagline.length >= 10 && { tagline }), ...(description && { description }) };
}

const REQUIRED = ['name', 'tagline', 'url', 'category', 'pricing'] as const;
/** What the maker gave, weakest first: the page at --from-url, then the file, then the flags. */
async function draftInput(c: Ctx): Promise<ProductInput> {
  const fromUrl = str(c, 'from-url'), file = str(c, 'file') === undefined ? {} : readJson(c);
  if (!isObject(file)) throw usage('The file must hold one JSON object with the listing\'s fields');
  return { ...(fromUrl !== undefined && await readSite(c.io, fromUrl)), ...file, ...given(c, 'name', 'tagline', 'url', 'category', 'pricing') } as ProductInput;
}

const bold = (c: Ctx, s: string): string => (c.color ? `\x1b[1m${s}\x1b[22m` : s);
const dim = (c: Ctx, s: string): string => (c.color ? `\x1b[2m${s}\x1b[22m` : s);

/** Aligned columns. `clip` is a column that may be cut short, so one long line does not push the rest off the screen. */
function table(c: Ctx, head: string[], rows: (string | number | null | undefined)[][], clip = -1): string {
  if (rows.length === 0) return 'Nothing found.';
  const cells = rows.map((r) => r.map((v, i) => { const s = String(v ?? '').replace(/\s+/g, ' '); return i === clip && s.length > 60 ? `${s.slice(0, 59)}…` : s; }));
  const width = head.map((h, i) => Math.max(h.length, ...cells.map((r) => r[i]?.length ?? 0)));
  const line = (r: string[]): string => r.map((v, i) => (i === r.length - 1 ? v : v.padEnd(width[i] ?? 0))).join('  ');
  return [bold(c, line(head)), ...cells.map(line)].join('\n');
}
/** "Label  value" lines, skipping the empty ones. */
function fields(c: Ctx, rows: [string, string | number | null | undefined | false][]): string {
  const kept = rows.filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false), w = Math.max(...kept.map(([k]) => k.length));
  return kept.map(([k, v]) => `${dim(c, k.padEnd(w))}  ${String(v)}`).join('\n');
}
const more = (c: Ctx, page: Page<unknown>): string => (page.next_cursor ? `\n\n${dim(c, `More: add --cursor ${page.next_cursor}`)}` : '');
const productTable = (c: Ctx, rows: Product[], last: [string, (p: Product) => string | undefined] = ['TAGLINE', (p) => p.tagline]): string =>
  table(c, ['SLUG', 'NAME', 'CATEGORY', 'PRICING', 'VOTES', 'RATING', last[0]], rows.map((p) => [p.slug, p.name, p.category, p.pricing, p.votes, p.rating ? p.rating.toFixed(1) : '-', last[1](p)]), 6);

const hub = (kind: 'mcpServers' | 'clis' | 'apis', what: string, bin: string, column: [string, (p: Product) => string | undefined]): Command => ({
  usage: bin, about: `List live products that have ${what}, most upvoted first.`, opts: ['category', 'limit', 'cursor'],
  examples: [`saasrectory ${bin}`, `saasrectory ${bin} --category "Developer Tools" --limit 50 --json`],
  async run(c) {
    const page = await c.api.hubs[kind]({ ...given(c, 'category'), ...paging(c) } as HubParams);
    return { json: page, text: productTable(c, page.data, column) + more(c, page) };
  },
});

const saved = (c: Ctx, p: OwnProduct, verb: string): Result => {
  const empty = ([['description', p.description], ['tags', p.tags.length], ['platforms', p.platforms.length], ['logo', p.logo_url], ['screenshots', p.screenshots.length], ['faq', p.faq.length]] as const).filter(([, v]) => !v).map(([k]) => k);
  return { json: p, text: [`${verb} ${p.slug} (${p.state}).`, ...(empty.length > 0 ? [`Still empty: ${empty.join(', ')}.`] : []), `Pick a plan, add pictures and submit it at ${p.manage_url}`].join('\n') };
};

export const COMMANDS: Record<string, Command> = {
  login: {
    usage: 'login', about: `Check an API key and store it for later commands. Make a key at ${SITE}/me/api.\nThe key is saved in a file only you can read. It is never printed. To skip the file, set SAASRECTORY_API_KEY instead.`,
    opts: ['with-token'], examples: ['saasrectory login', 'saasrectory login --with-token < key.txt'],
    async run(c) {
      if (!c.opts['with-token'] && !c.io.stdinIsTTY) throw usage('There is no terminal to ask on. Pipe the key in with "saasrectory login --with-token", or set SAASRECTORY_API_KEY');
      const key = (c.opts['with-token'] ? c.io.readStdin() : await c.io.askSecret(`API key (from ${SITE}/me/api): `)).trim();
      if (!key) throw usage('No key was given');
      const me = await new Saasrectory({ apiKey: key, fetch: c.io.fetch, baseUrl: c.io.env.SAASRECTORY_API_URL }).me.get(), file = saveKey(c.io.env, key);
      return { json: { handle: me.handle, scopes: me.scopes, config_file: file }, text: `Signed in as @${me.handle} (${me.scopes.join(', ')}). The key is stored in ${file}` };
    },
  },
  logout: {
    usage: 'logout', about: 'Delete the stored API key.', examples: ['saasrectory logout'],
    run(c) {
      const removed = deleteKey(c.io.env), env = !!c.io.env.SAASRECTORY_API_KEY;
      return { json: { removed, env_key_set: env }, text: (removed ? 'Signed out. The stored key is deleted.' : 'There was no stored key.') + (env ? '\nSAASRECTORY_API_KEY is still set in this shell, and commands will keep using it.' : '') };
    },
  },
  whoami: {
    usage: 'whoami', about: 'Show whose key is in use, its scopes, and where it came from.', auth: true, examples: ['saasrectory whoami', 'saasrectory whoami --json'],
    async run(c) {
      const me = await c.api.me.get(), source = loadKey(c.io.env)?.source ?? 'env';
      return { json: { ...me, key_source: source }, text: fields(c, [['Member', `@${me.handle}`], ['Profile', me.profile_url], ['Level', `${me.level} (${me.level_name}), ${me.xp} XP`], ['Scopes', me.scopes.join(', ')], ['Key from', source === 'env' ? 'SAASRECTORY_API_KEY' : configFile(c.io.env)]]) };
    },
  },
  search: {
    usage: 'search [query]', about: 'Search live products. Every filter is optional; with no query it lists them.',
    opts: ['category', 'tag', 'pricing', 'platform', 'has', 'sort', 'limit', 'cursor'],
    examples: ['saasrectory search crm', 'saasrectory search "email api" --pricing Freemium --has api --sort votes', 'saasrectory search --category AI --limit 100 --json'],
    async run(c) {
      const page = await c.api.products.list({ ...(c.args[0] && { q: c.args[0] }), ...given(c, 'category', 'tag', 'pricing', 'platform', 'has', 'sort'), ...paging(c) } as ProductListParams);
      return { json: page, text: productTable(c, page.data) + more(c, page) };
    },
  },
  show: {
    usage: 'show <slug>', about: 'Show one listing. With your own key it also shows your listing before it is live, with its state.', examples: ['saasrectory show acme', 'saasrectory show acme --json'],
    async run(c) {
      const p = await c.api.products.get(slugOf(c.args[0])), own = 'state' in p ? p : null;
      const addOns = (['mcp', 'cli', 'api'] as const).filter((k) => p.connect?.[k]);
      return { json: p, text: `${bold(c, p.name)}  ${p.tagline}\n\n${fields(c, [
        ['Slug', p.slug], ['Website', p.url], ['Listing', p.listing_url], ['Maker', p.maker && `@${p.maker}`], ['Category', p.niche ? `${p.category} (${p.niche})` : p.category],
        ['Pricing', p.price_from ? `${p.pricing}, from ${p.price_from}` : p.pricing], ['Votes', p.votes], ['Rating', p.rating ? `${p.rating.toFixed(1)} from ${p.review_count} reviews` : 'No reviews yet'],
        ['Tags', p.tags.join(', ')], ['Platforms', p.platforms.join(', ')], ['Add-ons', addOns.join(', ')], ['Launched', p.launched_at?.slice(0, 10)],
        ['State', own && `${own.state}, ${own.plan} plan`], ['Manage', own?.manage_url],
      ])}${p.description ? `\n\n${p.description}` : ''}` };
    },
  },
  launches: {
    usage: 'launches', about: 'One UTC day\'s launch board, best first.', opts: ['day'], examples: ['saasrectory launches', 'saasrectory launches --day 2026-01-31 --json'],
    async run(c) { const r = await c.api.launches.list(given(c, 'day')); return { json: r, text: `${bold(c, `Launches on ${r.day}`)}\n${productTable(c, r.data)}` }; },
  },
  categories: {
    usage: 'categories', about: 'Every category with how many live listings it has.', examples: ['saasrectory categories'],
    async run(c) { const r = await c.api.categories.list(); return { json: r, text: table(c, ['CATEGORY', 'LISTINGS'], r.data.map((x) => [x.name, x.count])) }; },
  },
  tags: {
    usage: 'tags', about: 'Tags in use, most used first.', examples: ['saasrectory tags', 'saasrectory tags --json'],
    async run(c) { const r = await c.api.tags.list(); return { json: r, text: table(c, ['TAG', 'LISTINGS'], r.data.map((x) => [x.tag, x.count])) }; },
  },
  alternatives: {
    usage: 'alternatives <slug>', about: 'What is offered instead of a product. The slug may be a product that is not listed, like intercom.', examples: ['saasrectory alternatives intercom'],
    async run(c) { const r = await c.api.products.alternatives(slugOf(c.args[0])); return { json: r, text: `${bold(c, `Alternatives to ${r.name}`)}${r.listed ? '' : ' (not listed here)'}\n${productTable(c, r.data)}` }; },
  },
  mcp: hub('mcpServers', 'an MCP server', 'mcp', ['SERVER', (p) => p.connect?.mcp?.url || [p.connect?.mcp?.runner, p.connect?.mcp?.pkg].filter(Boolean).join(' ')]),
  clis: hub('clis', 'a command-line tool', 'clis', ['COMMAND', (p) => p.connect?.cli?.bin]),
  apis: hub('apis', 'a public API', 'apis', ['DOCS', (p) => p.connect?.api?.docs]),
  'mcp install': {
    usage: 'mcp install <slug>', about: 'Print how to add a listed MCP server to a client, the same snippets as its listing page.\nPlaceholders like YOUR_API_KEY are yours to fill in. The Claude Code lines are commands, the rest are config files.',
    opts: ['client'], examples: ['saasrectory mcp install acme', 'saasrectory mcp install acme --client claude-code', 'saasrectory mcp install acme --client cursor --json'],
    async run(c) {
      const slug = slugOf(c.args[0]), client = str(c, 'client');
      if (client !== undefined && !(client in MCP_CLIENTS)) throw usage(`--client must be one of: ${Object.keys(MCP_CLIENTS).join(', ')}`);
      const p = await c.api.products.get(slug), mcp = p.connect?.mcp;
      if (!mcp) throw new Fail(EXIT.notFound, 'not_found', `${p.name} has no MCP server on its listing`);
      const data = mcpInstalls(mcp, slug).filter((i) => client === undefined || i.client === client);
      if (data.length === 0) throw new Fail(EXIT.failed, 'unsupported', `${MCP_CLIENTS[client as McpClient]} needs a server that runs locally, and this one is remote only. Try --client other`);
      return { json: { slug, name: p.name, data }, text: data.map((i) => `# ${MCP_CLIENTS[i.client]}, ${i.group.toLowerCase()}: ${i.where.toLowerCase()}\n${i.code}`).join('\n\n') };
    },
  },
  mine: {
    usage: 'mine', about: 'Your own listings at every stage, newest first.\nStates: draft, changes (sent back), review, scheduled, live, hidden (badge missing).', auth: true, examples: ['saasrectory mine', 'saasrectory mine --json'],
    async run(c) {
      const r = await c.api.me.products();
      return { json: r, text: table(c, ['SLUG', 'NAME', 'STATE', 'PLAN', 'BADGE', 'VOTES', 'MANAGE'], r.data.map((p) => [p.slug, p.name, p.state, p.plan, p.badge_verified ? 'verified' : '-', p.votes, p.manage_url])) };
    },
  },
  'draft create': {
    usage: 'draft create', about: `Make a draft listing from a JSON file, a page's own title and description, or both. Flags win over the file, the file over the page.\nA draft needs: ${REQUIRED.join(', ')}. When one is missing nothing is sent, and the command says which.\nA draft goes live only after you pick a plan and submit it on the site.`,
    opts: ['file', 'from-url', 'name', 'tagline', 'url', 'category', 'pricing'], auth: true,
    examples: ['saasrectory draft create --file listing.json', 'saasrectory draft create --from-url https://acme.com --category "Developer Tools" --pricing Freemium', 'cat listing.json | saasrectory draft create --file - --json'],
    async run(c) {
      const input = await draftInput(c), missing = REQUIRED.filter((k) => typeof input[k] !== 'string' || !input[k]);
      if (missing.length > 0) throw new Fail(EXIT.usage, 'missing_fields', `Not sent. The draft still needs: ${missing.join(', ')}. Add ${missing.length > 1 ? 'them' : 'it'} to the file or pass ${missing.map((k) => `--${k}`).join(', ')}`, { missing, draft: input });
      // The key makes the SDK's retry safe: a repeat cannot make a second draft.
      return saved(c, await c.api.products.create(input as ProductCreate, { idempotencyKey: randomUUID() }), 'Created draft');
    },
  },
  'draft update': {
    usage: 'draft update <slug>', about: 'Edit your listing, draft or live. Fields left out keep their value; sending links replaces all of them.', opts: ['file', 'name', 'tagline', 'url', 'category', 'pricing'], auth: true,
    examples: ['saasrectory draft update acme --file changes.json', 'saasrectory draft update acme --tagline "Invoices that send themselves"'],
    async run(c) {
      const slug = slugOf(c.args[0]), input = await draftInput(c);
      if (Object.keys(input).length === 0) throw usage('Nothing to change. Pass --file, or a field like --tagline');
      return saved(c, await c.api.products.update(slug, input), 'Saved');
    },
  },
  'tags set': {
    usage: 'tags set <slug> <tags>', about: 'Replace your listing\'s tags. Separate them with commas; pass "" to remove them all.', auth: true, examples: ['saasrectory tags set acme invoicing,open-source,self-hosted'],
    async run(c) {
      const slug = slugOf(c.args[0]), r = await c.api.products.setTags(slug, (c.args[1] ?? '').split(',').map((t) => t.trim()).filter(Boolean));
      return { json: r, text: r.tags.length > 0 ? `Tags of ${slug}: ${r.tags.join(', ')}` : `${slug} has no tags now.` };
    },
  },
  'intro set': {
    usage: 'intro set <slug>', about: 'Replace your listing\'s long introduction with a Markdown file (headings, lists, bold, italic, links, quotes, code; up to 8,000 characters). An empty file removes it.', opts: ['file'], auth: true, examples: ['saasrectory intro set acme --file intro.md', 'cat intro.md | saasrectory intro set acme --file -'],
    async run(c) {
      const slug = slugOf(c.args[0]), path = str(c, 'file');
      if (path === undefined) throw usage('Pass --file with a Markdown file, or --file - to read standard input');
      let text: string;
      try { text = path === '-' ? c.io.readStdin() : readFileSync(path, 'utf8'); } catch { throw usage(`Cannot read ${path}`); }
      const r = await c.api.products.setIntro(slug, text);
      return { json: r, text: r.intro ? `${slug} has a ${r.intro.length.toLocaleString('en-US')} character introduction now.` : `${slug} has no introduction now.` };
    },
  },
  'faq set': {
    usage: 'faq set <slug>', about: 'Replace your listing\'s questions and answers. The file is a list like [{ "q": "Is there a free plan?", "a": "Yes." }].', opts: ['file'], auth: true, examples: ['saasrectory faq set acme --file faq.json'],
    async run(c) {
      const slug = slugOf(c.args[0]), data = readJson(c), faq = isObject(data) ? data.faq : data;
      if (!Array.isArray(faq)) throw usage('The file must hold a list of { "q": ..., "a": ... }');
      const r = await c.api.products.setFaq(slug, faq as Faq[]);
      return { json: r, text: `${slug} has ${r.faq.length} ${r.faq.length === 1 ? 'question' : 'questions'} now.` };
    },
  },
  'connect set': {
    usage: 'connect set <slug>', about: 'Replace your listing\'s developer add-ons: its MCP server, command-line tool and API. The file is { "mcp": {...}, "cli": {...}, "api": {...} }.\nA part left out is removed. Never put a real key or token in it: name the variable or header.', opts: ['file'], auth: true,
    examples: ['saasrectory connect set acme --file connect.json'],
    async run(c) {
      const slug = slugOf(c.args[0]), data = readJson(c);
      if (!isObject(data)) throw usage('The file must hold one JSON object with mcp, cli or api');
      const r = await c.api.products.setConnect(slug, data as Connect), parts = Object.keys(r.connect);
      return { json: r, text: parts.length > 0 ? `Add-ons of ${slug}: ${parts.join(', ')}` : `${slug} has no add-ons now.` };
    },
  },
  vote: {
    usage: 'vote <slug>', about: 'Upvote a product. Voting twice changes nothing.', auth: true, examples: ['saasrectory vote acme'],
    async run(c) { const r = await c.api.products.vote(slugOf(c.args[0])); return { json: r, text: `Upvoted ${r.slug}. It has ${r.votes} ${r.votes === 1 ? 'vote' : 'votes'}.` }; },
  },
  unvote: {
    usage: 'unvote <slug>', about: 'Take your upvote back.', auth: true, examples: ['saasrectory unvote acme'],
    async run(c) { const r = await c.api.products.unvote(slugOf(c.args[0])); return { json: r, text: `Took your upvote off ${r.slug}. It has ${r.votes} ${r.votes === 1 ? 'vote' : 'votes'}.` }; },
  },
  badge: {
    usage: 'badge <slug>', about: 'Print a badge to paste into your site or README. Needs no key and no network, except with --list.\nEvery listing has featured, upvotes and rating. The rest are earned: an unearned kind draws the plain listing badge.\nFormats: html, markdown (GitHub marks README links nofollow, so keep one badge on your own site for the daily check), js (a plain link that a script turns into the badge), jsx (React), url (the image alone).',
    opts: ['kind', 'format', 'dark', 'list'], examples: ['saasrectory badge acme', 'saasrectory badge acme --kind upvotes --format markdown >> README.md', 'saasrectory badge acme --kind day --format jsx --dark', 'saasrectory badge acme --list'],
    async run(c) {
      const slug = slugOf(c.args[0]);
      if (c.opts.list) { const r = await c.api.products.badges(slug); return { json: r, text: table(c, ['KIND', 'NAME', 'IMAGE'], r.data.map((b) => [b.type, b.name, b.image_url])) }; }
      const kind = oneOf<BadgeType>(str(c, 'kind'), '--kind', BADGE_KINDS, 'featured'), dark = !!c.opts.dark;
      const format = oneOf<BadgeFormat | 'image'>(str(c, 'format'), '--format', [...BADGE_FORMATS, 'image'], 'html'), embeds = badgeEmbeds(slug, kind, dark), snippet = embeds[format === 'image' ? 'url' : format];
      return { json: { slug, kind, format: format === 'image' ? 'url' : format, dark, snippet, image_url: embeds.url, listing_url: `${SITE}/p/${slug}` }, text: snippet };
    },
  },
  'webhooks list': {
    usage: 'webhooks list', about: 'Your webhooks.', auth: true, examples: ['saasrectory webhooks list'],
    async run(c) { const r = await c.api.webhooks.list(); return { json: r, text: table(c, ['ID', 'URL', 'ON', 'FAILURES', 'EVENTS'], r.data.map((w) => [w.id, w.url, w.enabled ? 'yes' : 'no', w.failures, w.events.join(',')])) }; },
  },
  'webhooks add': {
    usage: 'webhooks add <url>', about: 'Add a webhook (5 at most). The answer is the only time its signing secret is shown, so store it.', opts: ['events'], auth: true,
    examples: ['saasrectory webhooks add https://acme.com/hooks/saasrectory --events product.approved,review.created'],
    async run(c) {
      const events = (str(c, 'events') ?? '').split(',').map((e) => e.trim()).filter(Boolean);
      if (events.length === 0) throw usage('Pass --events with at least one event type, like product.approved,review.created');
      const w = await c.api.webhooks.create({ url: c.args[0] ?? '', events: events as WebhookEventType[] }, { idempotencyKey: randomUUID() });
      return { json: w, text: `${fields(c, [['Id', w.id], ['URL', w.url], ['Events', w.events.join(', ')], ['Secret', w.secret]])}\n\nStore the secret now. It is not shown again.` };
    },
  },
  'webhooks remove': {
    usage: 'webhooks remove <id>', about: 'Delete a webhook.', auth: true, examples: ['saasrectory webhooks remove 3'],
    async run(c) { const id = hookId(c.args[0]); await c.api.webhooks.delete(id); return { json: { removed: true, id }, text: `Removed webhook ${id}.` }; },
  },
  'webhooks test': {
    usage: 'webhooks test <id>', about: 'Send a ping event now and say how the endpoint answered. Exits 1 when it was not delivered.', auth: true, examples: ['saasrectory webhooks test 3'],
    async run(c) {
      const r = await c.api.webhooks.test(hookId(c.args[0]));
      return { json: r, text: r.delivered ? `Delivered. The endpoint answered ${r.status}.` : `Not delivered: ${r.error ?? `the endpoint answered ${r.status}`}`, exit: r.delivered ? EXIT.ok : EXIT.failed };
    },
  },
  'webhooks deliveries': {
    usage: 'webhooks deliveries <id>', about: 'A webhook\'s latest deliveries, newest first.', opts: ['limit', 'cursor'], auth: true, examples: ['saasrectory webhooks deliveries 3 --limit 50'],
    async run(c) {
      const page = await c.api.webhooks.deliveries(hookId(c.args[0]), paging(c));
      return { json: page, text: table(c, ['EVENT', 'TYPE', 'TRIES', 'STATUS', 'DELIVERED', 'ERROR'], page.data.map((d) => [d.id, d.type, d.attempts, d.last_status ?? '-', d.delivered_at ?? '-', d.last_error]), 5) + more(c, page) };
    },
  },
  openapi: {
    usage: 'openapi', about: 'Print where the OpenAPI 3.1 description of the API is.', examples: ['saasrectory openapi', 'curl -s "$(saasrectory openapi)" | jq .paths'],
    run: () => ({ json: { openapi: `${SITE}/api/v1/openapi.json`, docs: `${SITE}/developers`, mcp: `${SITE}/api/mcp` }, text: `${SITE}/api/v1/openapi.json` }),
  },
};

function help(name?: string): string {
  const cmd = name === undefined ? undefined : COMMANDS[name];
  if (!cmd) {
    const w = Math.max(...Object.values(COMMANDS).map((x) => x.usage.length));
    return `saasrectory ${VERSION}: the Saasrectory directory from a terminal. Docs: ${SITE}/developers

Usage: saasrectory <command> [options]

Commands:
${Object.values(COMMANDS).map((x) => `  ${x.usage.padEnd(w)}  ${x.about.split(/\.\s|\.$|\n/)[0]}`).join('\n')}

Options for every command:
  --json      Print JSON instead of a table, for scripts and agents. Errors are JSON on standard error
  -h, --help  Explain a command, with examples: saasrectory search --help
  --version   Print the version

Environment:
  SAASRECTORY_API_KEY  The key to use. Wins over the one "saasrectory login" stored
  NO_COLOR             Set to turn colour off

Exit codes: 0 done, 1 failed, 2 wrong usage, 3 no key or not allowed, 4 not found, 5 rate limited`;
  }
  const opts = (cmd.opts ?? []).map((k): [string, string] => [`--${k}${'flag' in OPTIONS[k] ? '' : ' <value>'}`, OPTIONS[k].help]).concat([['--json', 'Print JSON instead'], ['-h, --help', 'Show this']]);
  const w = Math.max(...opts.map(([k]) => k.length));
  return `Usage: saasrectory ${cmd.usage} [options]\n\n${cmd.about}${cmd.auth ? '\nNeeds a key: run "saasrectory login" or set SAASRECTORY_API_KEY.' : ''}\n\nOptions:\n${opts.map(([k, v]) => `  ${k.padEnd(w)}  ${v}`).join('\n')}\n\nExamples:\n${cmd.examples.map((e) => `  ${e}`).join('\n')}`;
}

function toFail(e: unknown): Fail {
  if (e instanceof Fail) return e;
  if (e instanceof SaasrectoryError) {
    const exit = e.status === 401 || e.status === 403 ? EXIT.auth : e.status === 404 ? EXIT.notFound : e.status === 429 ? EXIT.rateLimited : e.status === 400 ? EXIT.usage : EXIT.failed;
    const hint = e.status === 401 ? ' Run "saasrectory login" or set SAASRECTORY_API_KEY.' : e.status === 429 && e.rateLimit.retryAfter !== null ? ` Try again in ${e.rateLimit.retryAfter} seconds.` : '';
    return new Fail(exit, e.code, e.message + hint, { status: e.status, ...(e.rateLimit.retryAfter !== null && { retry_after: e.rateLimit.retryAfter }) });
  }
  const err = e instanceof Error ? e : new Error(String(e)), code = (err as { code?: unknown }).code;
  if (typeof code === 'string' && code.startsWith('ERR_PARSE_ARGS')) return usage(err.message);
  if (err instanceof TypeError && err.message === 'fetch failed') return new Fail(EXIT.failed, 'network_error', `Could not reach ${SITE}. Check the connection and try again`);
  return new Fail(EXIT.failed, 'failed', err.message);
}

async function askSecret(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_chunk, _encoding, done) => done() }), terminal: true });
  process.stderr.write(question);
  try { return await new Promise<string>((resolve) => rl.question('', resolve)); } finally { rl.close(); process.stderr.write('\n'); }
}

const processIo = (): Io => ({
  env: process.env, fetch: (input, init) => fetch(input, init),
  out: (text) => { process.stdout.write(`${text}\n`); }, err: (text) => { process.stderr.write(`${text}\n`); },
  stdoutIsTTY: !!process.stdout.isTTY, stdinIsTTY: !!process.stdin.isTTY, readStdin: () => readFileSync(0, 'utf8'), askSecret,
});

/** Runs one command and returns its exit code. The command comes first, then its arguments and options. */
export async function run(argv: string[], over: Partial<Io> = {}): Promise<number> {
  const io: Io = { ...processIo(), ...over };
  if (argv[0] === 'help') argv = [...argv.slice(1), '--help'];
  const name = COMMANDS[`${argv[0]} ${argv[1]}`] ? `${argv[0]} ${argv[1]}` : argv[0] ?? '', cmd = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  try {
    if (!cmd) {
      if (argv.includes('--version')) { io.out(VERSION); return EXIT.ok; }
      if (name === '' || name === '--help' || name === '-h') { io.out(help()); return EXIT.ok; }
      const near = Object.keys(COMMANDS).filter((k) => k.startsWith(`${name} `));
      throw usage(near.length > 0 ? `"${name}" needs one of: ${near.join(', ')}` : `Unknown command "${name}". Run "saasrectory --help" for the list`);
    }
    const { values, positionals } = parseArgs({
      args: argv.slice(name.split(' ').length), allowPositionals: true, strict: true,
      options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, ...Object.fromEntries((cmd.opts ?? []).map((k) => [k, { type: 'flag' in OPTIONS[k] ? 'boolean' : 'string' } as const])) },
    });
    if (values.help) { io.out(help(name)); return EXIT.ok; }
    const min = (cmd.usage.match(/</g) ?? []).length, max = min + (cmd.usage.match(/\[/g) ?? []).length;
    if (positionals.length < min || positionals.length > max) throw usage(`Usage: saasrectory ${cmd.usage}`);
    const key = loadKey(io.env);
    if (cmd.auth && !key) throw new Fail(EXIT.auth, 'key_required', `This needs an API key. Run "saasrectory login" or set SAASRECTORY_API_KEY. Make a key at ${SITE}/me/api`);
    const result = await cmd.run({ args: positionals, opts: values, io, api: new Saasrectory({ apiKey: key?.key, fetch: io.fetch, baseUrl: io.env.SAASRECTORY_API_URL }), color: io.stdoutIsTTY && !io.env.NO_COLOR });
    io.out(values.json ? JSON.stringify(result.json, null, 2) : result.text);
    return result.exit ?? EXIT.ok;
  } catch (e) {
    const f = toFail(e);
    io.err(argv.includes('--json') ? JSON.stringify({ error: { code: f.code, message: f.message, ...f.extra } }) : `Error: ${f.message}${f.code === 'usage' && cmd ? `\nRun "saasrectory ${name} --help" for its options and examples.` : ''}`);
    return f.exit;
  }
}
