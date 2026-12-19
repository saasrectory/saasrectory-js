import type {
  ApiIndex, Badge, CategoryCount, Connect, Delivery, ErrorCode, Faq, HubParams, List, Me, Member, OwnProduct, Page, PageParams, Product, ProductCreate, ProductInput,
  ProductListParams, Review, ReviewInput, TagCount, Vote, Webhook, WebhookCreate, WebhookTest, WebhookUpdate,
} from './types.js';

export interface ClientOptions {
  /** A key from https://saasrectory.com/me/api, starting with sr_live_. Public reads work without one. */
  apiKey?: string | undefined;
  baseUrl?: string | undefined;
  /** Defaults to the runtime's own fetch. */
  fetch?: typeof fetch;
  /** How many times a failed idempotent call is tried again. Default 2. */
  maxRetries?: number;
}

/** The RateLimit-* headers of an answer, in the units the server sends: counts, and seconds for reset and retryAfter. null when a header is absent. */
export interface RateLimit { limit: number | null; remaining: number | null; reset: number | null; retryAfter: number | null }

/** Any answer that is not 2xx. `code` is stable and meant for programs; `message` says what to change. */
export class SaasrectoryError extends Error {
  override readonly name = 'SaasrectoryError';
  constructor(readonly status: number, readonly code: ErrorCode | 'unknown' | (string & {}), message: string, readonly rateLimit: RateLimit) { super(message); }
}

/** POST calls take this. With a key set, a repeat with the same idempotency key within 24 hours gets the first answer back and changes nothing, which also makes the call safe to retry. */
export interface WriteOptions { idempotencyKey?: string }

interface Req { method?: string; query?: object; body?: unknown; idempotencyKey?: string | undefined }

// Past this the caller is better off hearing about the limit than hanging. The server's window is 60 seconds.
const MAX_WAIT_SECONDS = 60;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const num = (h: Headers, name: string): number | null => { const v = h.get(name); return v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v); };
const seg = (v: string | number): string => encodeURIComponent(String(v));

export class Saasrectory {
  readonly #apiKey: string | undefined;
  readonly #baseUrl: string;
  readonly #fetch: typeof fetch;
  readonly #maxRetries: number;

  constructor(options: ClientOptions = {}) {
    this.#apiKey = options.apiKey;
    this.#baseUrl = (options.baseUrl ?? 'https://saasrectory.com/api/v1').replace(/\/+$/, '');
    // Called unbound, the platform fetch throws in browsers and workers.
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
    this.#maxRetries = options.maxRetries ?? 2;
  }

  /** One request. Tried again on 429, 5xx or a network failure, only when a repeat cannot change anything twice: GET, PUT, DELETE, or a POST with an idempotency key. */
  async #request<T>(path: string, { method = 'GET', query, body, idempotencyKey }: Req = {}): Promise<T> {
    const url = new URL(this.#baseUrl + path);
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    const headers: Record<string, string> = { accept: 'application/json' };
    if (this.#apiKey) headers.authorization = `Bearer ${this.#apiKey}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
    const init: RequestInit = { method, headers, ...(body !== undefined && { body: JSON.stringify(body) }) };
    const repeatable = method === 'GET' || method === 'PUT' || method === 'DELETE' || (method === 'POST' && !!idempotencyKey);

    for (let attempt = 0; ; attempt++) {
      const canRetry = repeatable && attempt < this.#maxRetries;
      const backoff = 0.5 * 2 ** attempt;
      let res: Response;
      try { res = await this.#fetch(url.toString(), init); }
      catch (e) { if (!canRetry) throw e; await sleep(backoff * 1000); continue; }
      if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;

      const rateLimit: RateLimit = { limit: num(res.headers, 'ratelimit-limit'), remaining: num(res.headers, 'ratelimit-remaining'), reset: num(res.headers, 'ratelimit-reset'), retryAfter: num(res.headers, 'retry-after') };
      const wait = rateLimit.retryAfter ?? backoff;
      if (canRetry && (res.status === 429 || res.status >= 500) && wait <= MAX_WAIT_SECONDS) { await res.body?.cancel(); await sleep(Math.max(0, wait) * 1000); continue; }
      const parsed = await res.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
      throw new SaasrectoryError(res.status, parsed?.error?.code ?? 'unknown', parsed?.error?.message ?? `The API answered ${res.status}`, rateLimit);
    }
  }

  /** Every row of a paged list, fetching the next page as the loop reaches it. */
  async *#all<T, P extends PageParams>(page: (params: P) => Promise<Page<T>>, params: P): AsyncGenerator<T, void, undefined> {
    let cursor = params.cursor;
    do {
      const got = await page({ ...params, cursor });
      yield* got.data;
      cursor = got.next_cursor ?? undefined;
    } while (cursor);
  }

  /** Where the docs, the OpenAPI description and the MCP server are. */
  index = (): Promise<ApiIndex> => this.#request('/');
  /** The OpenAPI 3.1 description of the API. */
  openapi = (): Promise<Record<string, unknown>> => this.#request('/openapi.json');
  /** The top 50 members by XP. */
  leaderboard = (): Promise<List<Member>> => this.#request('/leaderboard');

  readonly products = {
    /** Search and list live products, one page. */
    list: (params: ProductListParams = {}): Promise<Page<Product>> => this.#request('/products', { query: params }),
    /** Every match, across pages: `for await (const p of client.products.iterate({ q: 'crm' }))`. */
    iterate: (params: ProductListParams = {}): AsyncGenerator<Product, void, undefined> => this.#all(this.products.list, params),
    /** A live listing with its competitors. With the maker's own key it answers at any stage, as OwnProduct. */
    get: (slug: string): Promise<Product | OwnProduct> => this.#request(`/products/${seg(slug)}`),
    /** Makes a draft. It goes live only after the maker finishes the steps at its manage_url on the site. */
    create: (input: ProductCreate, options: WriteOptions = {}): Promise<OwnProduct> => this.#request('/products', { method: 'POST', body: input, idempotencyKey: options.idempotencyKey }),
    /** Edits your listing. Fields left out keep their value. */
    update: (slug: string, input: ProductInput): Promise<OwnProduct> => this.#request(`/products/${seg(slug)}`, { method: 'PATCH', body: input }),
    /** What is offered instead of a product. The slug may be a product that is not listed, like "intercom". */
    alternatives: (slug: string): Promise<List<Product> & { name: string; listed: boolean }> => this.#request(`/products/${seg(slug)}/alternatives`),
    /** The badges a live product has earned, each with the address of its image. */
    badges: (slug: string): Promise<List<Badge> & { slug: string }> => this.#request(`/badges/${seg(slug)}`),
    /** Replaces your listing's tags. */
    setTags: (slug: string, tags: string[]): Promise<{ tags: string[] }> => this.#request(`/products/${seg(slug)}/tags`, { method: 'PUT', body: { tags } }),
    /** Replaces your listing's questions and answers. */
    /** Replaces the long introduction (Markdown, up to 8,000 characters). An empty string removes it. */
    setIntro: (slug: string, intro: string): Promise<{ intro: string }> => this.#request(`/products/${seg(slug)}/intro`, { method: 'PUT', body: { intro } }),
    setFaq: (slug: string, faq: Faq[]): Promise<{ faq: Faq[] }> => this.#request(`/products/${seg(slug)}/faq`, { method: 'PUT', body: { faq } }),
    /** Replaces your listing's developer add-ons. A part left out or sent empty is removed. */
    setConnect: (slug: string, connect: Connect): Promise<{ connect: Connect }> => this.#request(`/products/${seg(slug)}/connect`, { method: 'PUT', body: connect }),
    /** Upvotes a product. Voting twice changes nothing. */
    vote: (slug: string, options: WriteOptions = {}): Promise<Vote> => this.#request(`/products/${seg(slug)}/vote`, { method: 'POST', idempotencyKey: options.idempotencyKey }),
    /** Takes your upvote back. */
    unvote: (slug: string): Promise<Vote> => this.#request(`/products/${seg(slug)}/vote`, { method: 'DELETE' }),
  };

  readonly reviews = {
    /** Reviews of a product, most helpful first, one page. */
    list: (slug: string, params: PageParams = {}): Promise<Page<Review>> => this.#request(`/products/${seg(slug)}/reviews`, { query: params }),
    iterate: (slug: string, params: PageParams = {}): AsyncGenerator<Review, void, undefined> => this.#all((p) => this.reviews.list(slug, p), params),
    /** One review per member and product, and not of your own product. A second one fails with code "conflict". */
    create: (slug: string, input: ReviewInput, options: WriteOptions = {}): Promise<Review> => this.#request(`/products/${seg(slug)}/reviews`, { method: 'POST', body: input, idempotencyKey: options.idempotencyKey }),
  };

  readonly launches = {
    /** One UTC day's launch board, best first. `day` is a date like 2026-01-31; default today. */
    list: (params: { day?: string } = {}): Promise<List<Product> & { day: string }> => this.#request('/launches', { query: params }),
  };

  readonly categories = {
    /** Every category with how many live listings it has. */
    list: (): Promise<List<CategoryCount>> => this.#request('/categories'),
  };

  readonly tags = {
    /** Tags in use, most used first. */
    list: (): Promise<List<TagCount>> => this.#request('/tags'),
  };

  /** Live listings that have an MCP server, a command-line tool or a public API, most upvoted first. */
  readonly hubs = {
    mcpServers: (params: HubParams = {}): Promise<Page<Product>> => this.#request('/mcp-servers', { query: params }),
    clis: (params: HubParams = {}): Promise<Page<Product>> => this.#request('/clis', { query: params }),
    apis: (params: HubParams = {}): Promise<Page<Product>> => this.#request('/apis', { query: params }),
    /** Every listing of one hub, across pages. */
    iterate: (hub: 'mcpServers' | 'clis' | 'apis', params: HubParams = {}): AsyncGenerator<Product, void, undefined> => this.#all(this.hubs[hub], params),
  };

  /** The key's owner. Needs a key. */
  readonly me = {
    get: (): Promise<Me> => this.#request('/me'),
    /** Your own listings at every stage, newest first. */
    products: (): Promise<List<OwnProduct>> => this.#request('/me/products'),
  };

  /** Needs a key; changes need the write scope. */
  readonly webhooks = {
    list: (): Promise<List<Webhook>> => this.#request('/webhooks'),
    /** Up to 5. The answer is the only time the secret is shown, so store it. */
    create: (input: WebhookCreate, options: WriteOptions = {}): Promise<Webhook & { secret: string }> => this.#request('/webhooks', { method: 'POST', body: input, idempotencyKey: options.idempotencyKey }),
    get: (id: number): Promise<Webhook> => this.#request(`/webhooks/${seg(id)}`),
    /** Changes a webhook, turns it on or off, or rotates its secret. */
    update: (id: number, input: WebhookUpdate): Promise<Webhook> => this.#request(`/webhooks/${seg(id)}`, { method: 'PATCH', body: input }),
    delete: (id: number): Promise<void> => this.#request(`/webhooks/${seg(id)}`, { method: 'DELETE' }),
    /** Sends a ping event now and says how the endpoint answered. */
    test: (id: number): Promise<WebhookTest> => this.#request(`/webhooks/${seg(id)}/test`, { method: 'POST' }),
    /** A webhook's latest 200 deliveries, newest first, one page. */
    deliveries: (id: number, params: PageParams = {}): Promise<Page<Delivery>> => this.#request(`/webhooks/${seg(id)}/deliveries`, { query: params }),
    iterateDeliveries: (id: number, params: PageParams = {}): AsyncGenerator<Delivery, void, undefined> => this.#all((p) => this.webhooks.deliveries(id, p), params),
  };
}
