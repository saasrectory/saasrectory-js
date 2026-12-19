import type { Faq, HubParams, Page, Product, ProductCreate, ProductInput, ProductListParams, Saasrectory } from '@saasrectory/sdk';
import { faqInput, productInput, type Schema } from './product-input.js';

// The same tools, with the same names, descriptions and input schemas, as the hosted server at https://saasrectory.com/api/mcp,
// so a client can swap one for the other. Here each one is a call to the public REST API through @saasrectory/sdk.

export type Args = Record<string, unknown>;

export interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: Schema;
  /** 'key' tools read the key owner's own data; 'write' tools change something. Both are offered only when a key is set. */
  needs?: 'key' | 'write';
  /** Hints beyond read-only or not. A write is taken as destructive and not idempotent unless said otherwise. */
  hints?: { destructiveHint?: boolean; idempotentHint?: boolean };
  run: (client: Saasrectory, args: Args) => Promise<unknown>;
}

const input = (properties: Schema = {}, required: string[] = []): Schema => ({ type: 'object', properties, ...(required.length > 0 && { required }), additionalProperties: false });
const slug = { type: 'string', description: 'The product\'s slug: the last part of its listing address.' };
const paging = {
  limit: { type: 'integer', minimum: 1, maximum: 100, default: 20, description: 'Rows to return.' },
  cursor: { type: 'string', description: 'next_cursor from the answer before, to get the next page.' },
};
const category = { type: 'string', enum: productInput.category!.enum, description: 'Only this category.' };
const platforms = (productInput.platforms!.items as Schema).enum;

const hub = (name: string, kind: 'mcp' | 'cli' | 'api', what: string, list: (client: Saasrectory, params: HubParams) => Promise<Page<Product>>): Tool => ({
  name, title: `List products with ${what}`, inputSchema: input({ category, ...paging }),
  description: `Lists live products that ship ${what}, most upvoted first. Each product's "connect.${kind}" field holds the details to use it.`,
  run: (c, a) => list(c, a as HubParams),
});

/** To everyone but its maker an unlaunched product does not exist; a comparison is of live products only, with or without a key. */
async function live(client: Saasrectory, s: string): Promise<Product> {
  const p = await client.products.get(s);
  if ('state' in p && p.state !== 'live') throw new Error(`Product "${s}" not found`);
  return p;
}

export const TOOLS: Tool[] = [
  { name: 'search_products', title: 'Search products',
    description: 'Searches live products by words and filters. Each word in q must start a word in the name, tagline, category, description, a tag or a developer add-on. Returns a page of products and a next_cursor.',
    inputSchema: input({
      q: { type: 'string', description: 'Words to find. Leave out to list everything.' }, category, tag: { type: 'string', description: 'Only products with this tag.' },
      pricing: { type: 'string', enum: productInput.pricing!.enum }, platform: { type: 'string', enum: platforms },
      has: { type: 'string', enum: ['mcp', 'cli', 'api'], description: 'Only products with an MCP server, a CLI or an API.' },
      sort: { type: 'string', enum: ['trending', 'new', 'votes', 'rating'], default: 'trending' }, ...paging,
    }),
    run: (c, a) => c.products.list(a as ProductListParams) },
  { name: 'get_product', title: 'Get a product',
    description: 'Returns one live product in full: description, pricing, links, questions and answers, developer add-ons, votes, rating and the competitors it names. With the maker\'s own key it also returns their unlaunched drafts.',
    inputSchema: input({ slug }, ['slug']), run: (c, a) => c.products.get(a.slug as string) },
  { name: 'list_launches', title: 'List a day\'s launches', description: 'Returns the launch board of one UTC day, best first. Default is today.',
    inputSchema: input({ day: { type: 'string', description: 'A UTC day like 2026-01-31.', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } }), run: (c, a) => c.launches.list(a as { day?: string }) },
  { name: 'list_categories', title: 'List categories', description: 'Returns every category with how many live products it has.', inputSchema: input(), run: (c) => c.categories.list() },
  { name: 'get_alternatives', title: 'Get alternatives',
    description: 'Returns what is offered instead of a product: first the products that name it as a competitor, then others in its category. The slug may be a well-known product that is not listed here, written in lowercase with dashes, like "intercom".',
    inputSchema: input({ slug }, ['slug']), run: (c, a) => c.products.alternatives(a.slug as string) },
  { name: 'compare_products', title: 'Compare products', description: 'Returns 2 to 4 live products in full, in the order asked, to compare them side by side.',
    inputSchema: input({ slugs: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4, description: 'The products\' slugs.' } }, ['slugs']),
    run: async (c, a) => {
      const list = [...new Set(a.slugs as string[])];
      if (list.length < 2 || list.length > 4) throw new Error('slugs must name 2 to 4 different products');
      return { data: await Promise.all(list.map((s) => live(c, s))) };
    } },
  hub('list_mcp_servers', 'mcp', 'an MCP server', (c, p) => c.hubs.mcpServers(p)),
  hub('list_clis', 'cli', 'a command-line tool', (c, p) => c.hubs.clis(p)),
  hub('list_apis', 'api', 'a public API', (c, p) => c.hubs.apis(p)),
  { name: 'list_my_products', title: 'List my products', needs: 'key',
    description: 'Needs an API key. Returns the key owner\'s own listings at every stage, each with its state (draft, changes, review, scheduled, live, hidden) and the address where the launch is managed.',
    inputSchema: input(), run: (c) => c.me.products() },
  { name: 'create_draft', title: 'Create a draft listing', needs: 'write', hints: { destructiveHint: false },
    description: 'Needs an API key with the write scope. Creates a draft listing for the key\'s owner. A draft is not public: its maker still has to pick a plan and a launch day, verify the badge or pay, and submit it on the site at the returned manage_url.',
    inputSchema: input(productInput, ['name', 'tagline', 'url', 'category', 'pricing']), run: (c, a) => c.products.create(a as unknown as ProductCreate) },
  { name: 'update_draft', title: 'Update a listing', needs: 'write', hints: { idempotentHint: true },
    description: 'Needs an API key with the write scope. Edits one of the key owner\'s own listings, a draft or a live one. Fields left out keep their value. Edits to a live listing pass the site\'s wording checks first; a launch in review cannot be edited.',
    inputSchema: input({ slug, ...productInput }, ['slug']), run: (c, { slug: s, ...rest }) => c.products.update(s as string, rest as ProductInput) },
  { name: 'set_tags', title: 'Set a listing\'s tags', needs: 'write', hints: { idempotentHint: true },
    description: 'Needs an API key with the write scope. Replaces the tags of one of the key owner\'s listings.',
    inputSchema: input({ slug, tags: productInput.tags }, ['slug', 'tags']), run: (c, a) => c.products.setTags(a.slug as string, a.tags as string[]) },
  { name: 'set_faq', title: 'Set a listing\'s questions and answers', needs: 'write', hints: { idempotentHint: true },
    description: 'Needs an API key with the write scope. Replaces the questions and answers of one of the key owner\'s listings.',
    inputSchema: input({ slug, faq: faqInput }, ['slug', 'faq']), run: (c, a) => c.products.setFaq(a.slug as string, a.faq as Faq[]) },
  { name: 'set_intro', title: 'Set a listing\'s long introduction', needs: 'write', hints: { idempotentHint: true },
    description: 'Needs an API key with the write scope. Replaces the long introduction of one of the key owner\'s listings: Markdown (headings, lists, bold, italic, links, quotes, code; no images, tables or HTML), up to 8,000 characters, different from the short description. An empty string removes it.',
    inputSchema: input({ slug, intro: { type: 'string', maxLength: 8000, description: 'The introduction in Markdown.' } }, ['slug', 'intro']), run: (c, a) => c.products.setIntro(a.slug as string, a.intro as string) },
  { name: 'vote', title: 'Upvote a product', needs: 'write', hints: { destructiveHint: false, idempotentHint: true },
    description: 'Needs an API key with the write scope. Upvotes a live product as the key\'s owner, or takes the upvote back with remove: true. One vote per member; repeating it changes nothing.',
    inputSchema: input({ slug, remove: { type: 'boolean', description: 'true takes the upvote back.' } }, ['slug']),
    run: (c, a) => (a.remove === true ? c.products.unvote(a.slug as string) : c.products.vote(a.slug as string)) },
];
