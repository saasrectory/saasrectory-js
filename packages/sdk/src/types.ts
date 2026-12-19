// Types for every schema in openapi.json (repo root), written by hand. When the description changes, change these with it.

export type Category = 'AI' | 'Analytics' | 'Community' | 'Customer Support' | 'Developer Tools' | 'E-commerce' | 'Finance' | 'HR' | 'Marketing' | 'No-Code' | 'Productivity' | 'Sales' | 'Security';
export type Pricing = 'Free' | 'Freemium' | 'Paid' | 'Open Source';
export type Platform =
  | 'Web' | 'iOS' | 'iPad' | 'Android' | 'Mac' | 'Windows' | 'Linux' | 'CLI' | 'Browser extension' | 'VS Code extension' | 'JetBrains plugin'
  | 'Slack app' | 'Teams app' | 'Discord bot' | 'Figma plugin' | 'WordPress plugin' | 'Shopify app' | 'Apple Watch' | 'Vision Pro' | 'API' | 'SDK' | 'MCP server' | 'Self-hosted';
export type TeamSize = '' | 'Just me' | '2 to 10' | '11 to 50' | '51 to 200' | '201 to 500' | '501 to 1,000' | 'Over 1,000';
export type LinkKind = 'docs' | 'changelog' | 'blog' | 'pricing' | 'help' | 'status' | 'roadmap' | 'affiliate' | 'x' | 'linkedin' | 'github' | 'discord' | 'youtube' | 'instagram' | 'tiktok' | 'facebook' | 'threads' | 'bluesky' | 'reddit' | 'telegram' | 'producthunt' | 'mastodon';
export type BadgeType = 'featured' | 'upvotes' | 'rating' | 'toprated' | 'day' | 'winner' | 'month' | 'year' | 'category' | 'soon' | 'promoted' | 'verified' | 'uptime';
export type AddOn = 'mcp' | 'cli' | 'api';
export type Sort = 'trending' | 'new' | 'votes' | 'rating';
export type Scope = 'read' | 'write';
export type WebhookEventType =
  | 'product.submitted' | 'product.approved' | 'product.rejected' | 'product.launched' | 'product.updated' | 'review.created'
  | 'comment.created' | 'vote.milestone' | 'badge.verified' | 'badge.lapsed' | 'payment.received' | 'endpoint.down' | 'endpoint.recovered';
export type ErrorCode =
  | 'invalid_json' | 'invalid_parameter' | 'invalid_cursor' | 'invalid_key' | 'key_required' | 'scope_required' | 'forbidden' | 'not_found' | 'method_not_allowed'
  | 'conflict' | 'idempotency_in_progress' | 'idempotency_key_reused' | 'too_large' | 'refused' | 'rate_limited' | 'internal';

/** The short answers a buyer scans first. */
export interface Pitch { problem: string; solution: string; audience: string; use_cases: string[]; features: string[] }
/** Who is behind the product, as anyone may see it. */
export interface Company { name: string; founded: string; size: TeamSize; city: string; country: string }
/** The company with the contact details only the maker reads back. */
export interface OwnCompany extends Company { email: string; phone: string; address: string }
export interface Faq { q: string; a: string }

/** An MCP server. Needs url or pkg. Field names are camelCase, as the site stores them. */
export interface McpAddOn {
  name?: string; registry?: string; url?: string; transport?: 'streamable-http' | 'sse'; runner?: 'npx' | 'uvx' | 'bunx' | 'docker'; pkg?: string;
  args?: string[];
  /** Names of the environment variables it needs. Names only, never values. */
  env?: string[];
  auth?: 'none' | 'api-key' | 'bearer' | 'oauth'; header?: string;
  tools?: { name: string; description?: string }[];
  /** When the site last read the tools from the live server, in milliseconds. Read only. */
  toolsReadAt?: number | null;
  resources?: number | null; prompts?: number | null; repo?: string; docs?: string; license?: string; official?: boolean;
}
/** A command-line tool. Needs bin and at least one install. */
export interface CliAddOn {
  bin?: string;
  installs?: { via: 'npm' | 'pnpm' | 'brew' | 'curl' | 'pip' | 'pipx' | 'uv' | 'cargo' | 'go' | 'docker' | 'winget' | 'scoop'; id: string }[];
  repo?: string; docs?: string; examples?: { command: string; description?: string }[];
}
/** A public API. Needs docs. */
export interface ApiAddOn {
  docs?: string; baseUrl?: string; schemaUrl?: string; style?: 'rest' | 'graphql' | 'grpc' | 'websocket';
  auth?: ('none' | 'apiKey' | 'bearer' | 'basic' | 'oauth2')[]; sdks?: { language: string; url: string }[];
  rateLimit?: string; sandbox?: boolean; freeTier?: boolean; webhooks?: boolean; statusUrl?: string;
}
/** Developer add-ons. Every address must be public https. Never send a real key or token: name the variable or header. */
export interface Connect { mcp?: McpAddOn; cli?: CliAddOn; api?: ApiAddOn }

/** What a maker sends to create or edit a listing. In an edit, fields left out keep their value. */
export interface ProductInput {
  name?: string; tagline?: string; description?: string; url?: string; category?: Category; niche?: string; pricing?: Pricing; price_from?: string;
  tags?: string[]; platforms?: Platform[]; integrations?: string[]; stack?: string[]; video?: string;
  /** Sending links replaces all of them. */
  links?: Partial<Record<LinkKind, string>>;
  competitors?: string[]; pitch?: Partial<Pitch>; company?: Partial<OwnCompany>; support_email?: string;
}
/** A new draft needs these five. */
export type ProductCreate = ProductInput & Required<Pick<ProductInput, 'name' | 'tagline' | 'url' | 'category' | 'pricing'>>;

/** A live listing as anyone may see it. */
export interface EndpointUptime { up: boolean; uptime_24h: number | null; uptime_7d: number | null; uptime_30d: number | null; response_ms_p50: number | null; response_ms_p95: number | null; checks_30d: number; last_checked_at: string }
export interface Product {
  slug: string; listing_url: string; maker: string;
  name: string; tagline: string; description: string; url: string; category: Category; niche: string; pricing: Pricing; price_from: string;
  tags: string[]; platforms: Platform[]; integrations: string[]; stack: string[]; video: string;
  links: Partial<Record<LinkKind, string>>; competitors: string[]; pitch: Pitch; company: Company;
  logo_url: string | null; screenshots: string[]; /** The long introduction, in Markdown. */ intro: string; faq: Faq[]; connect: Connect;
  /** On one product and in the hub lists only: uptime and response time of its MCP server and API, checked every 5 minutes. */
  uptime?: { mcp: EndpointUptime | null; api: EndpointUptime | null };
  deal: { text: string; code: string } | null;
  featured: boolean; votes: number; review_count: number;
  /** Average of 1 to 5, or 0 with no reviews. */
  rating: number;
  launched_at: string | null; relaunched_at: string | null;
}
export type LaunchState = 'draft' | 'changes' | 'review' | 'scheduled' | 'live' | 'hidden';
/** A listing as its maker sees it, at any stage. */
export interface OwnProduct extends Omit<Product, 'company'> {
  company: OwnCompany; support_email: string; state: LaunchState; plan: 'free' | 'launch' | 'featured'; badge_verified: boolean; reject_reason: string; created_at: string | null;
  /** Where the maker picks a plan and a day, verifies the badge or pays, and submits. None of that can be done through the API. */
  manage_url: string;
}

export interface Review {
  id: number; author: string; rating: number; title: string; body: string; pros: string; cons: string; reply: string | null;
  scores: { ease: number | null; value: number | null; support: number | null }; helpful_count: number; created_at: string | null;
}
export interface ReviewInput { rating: number; body: string; title?: string; pros?: string; cons?: string; ease?: number; value?: number; support?: number }
export interface Vote { slug: string; voted: boolean; votes: number }
export interface Member {
  rank: number; handle: string; profile_url: string; xp: number; level: number; level_name: string;
  upvotes: number; reviews: number; comments: number; submissions: number; podiums: number; streak: number;
}
export interface Me { handle: string; profile_url: string; xp: number; level: number; level_name: string; scopes: Scope[] }
export interface CategoryCount { name: Category; count: number }
export interface TagCount { tag: string; count: number }
export interface Badge { type: BadgeType; name: string; image_url: string; image_url_dark: string }
export interface ApiIndex { name: string; version: string; docs: string; openapi: string; mcp: string }

export interface Webhook {
  id: number; url: string; events: WebhookEventType[]; enabled: boolean;
  /** Failed tries in a row. At 20 the webhook is turned off. */
  failures: number;
  disabled_at: string | null; created_at: string | null;
  /** Present only in the answer to creating the webhook or rotating its secret. */
  secret?: string;
}
export interface WebhookCreate { url: string; events: WebhookEventType[] }
export interface WebhookUpdate {
  url?: string; events?: WebhookEventType[];
  /** true turns a webhook back on and clears its failure count. */
  enabled?: boolean;
  /** true makes a new secret and returns it once. */
  rotate_secret?: boolean;
}
export interface WebhookTest { delivered: boolean; status: number | null; error: string | null }
export interface Delivery {
  /** The event id, also sent in the Saasrectory-Event-Id header. */
  id: string;
  type: string; attempts: number; delivered_at: string | null; next_attempt_at: string | null; last_status: number | null; last_error: string | null; created_at: string | null;
}
/** The body POSTed to a webhook. */
export interface WebhookEvent {
  id: string; type: WebhookEventType | 'ping';
  /** Unix seconds. */
  created: number;
  /** The product, plus what the event adds: outcome, launch_at, reason, review, comment, votes and milestone, or plan and amount_cents. A ping has only a message. */
  data: { product?: { slug: string; name: string; status: string; url: string }; [key: string]: unknown };
}

export interface List<T> { data: T[] }
export interface Page<T> extends List<T> {
  /** Pass as cursor to get the next page. null on the last page. */
  next_cursor: string | null;
}
export interface PageParams {
  /** Rows per page, 1 to 100. Default 20. */
  limit?: number;
  cursor?: string;
}
export interface ProductListParams extends PageParams { q?: string; category?: Category; tag?: string; pricing?: Pricing; platform?: Platform; has?: AddOn; sort?: Sort }
export interface HubParams extends PageParams { category?: Category }
