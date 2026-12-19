import { McpServer, fromJsonSchema, type CallToolResult, type GetPromptResult, type JsonSchemaType } from '@modelcontextprotocol/server';
import { Saasrectory, SaasrectoryError, type ClientOptions } from '@saasrectory/sdk';
import { TOOLS, type Args } from './tools.js';

export { TOOLS, type Tool } from './tools.js';

/** Kept equal to package.json by a test. */
export const VERSION = '0.1.0';

const SITE = 'https://saasrectory.com';
const instructions = (hasKey: boolean): string =>
  `Saasrectory is a directory of SaaS products with launches, upvotes and reviews. Search and read tools need no key. ${hasKey
    ? 'An API key is set, so the tools that list and change the key owner\'s own listings are on.'
    : `The tools that change something are off: they appear when the server is started with SAASRECTORY_API_KEY set to a key from ${SITE}/me/api.`} A draft made here goes live only after its maker finishes the launch steps on the site.`;

/** What the model reads when a call fails: the API's own message, which says what to change. */
function explain(e: unknown): string {
  if (e instanceof SaasrectoryError) {
    const wait = e.status === 429 && e.rateLimit.retryAfter !== null ? ` Try again in ${e.rateLimit.retryAfter} seconds.` : '';
    const key = e.status === 401 ? ` Check SAASRECTORY_API_KEY; keys are made at ${SITE}/me/api.` : '';
    return `${e.message}${wait}${key}`;
  }
  return e instanceof Error ? e.message || 'The request to saasrectory.com failed' : String(e);
}

const say = (text: string): GetPromptResult => ({ messages: [{ role: 'user', content: { type: 'text', text } }] });
const args = (properties: Record<string, { type: 'string'; description: string }>, required: string[]) =>
  fromJsonSchema<Record<string, string | undefined>>({ type: 'object', properties, required });

/**
 * The server, not yet connected to a transport. Without `apiKey` it offers the public read tools only.
 * `fetch` and `baseUrl` go to the API client unchanged; tests pass a stub.
 */
export function createServer(options: Pick<ClientOptions, 'apiKey' | 'fetch' | 'baseUrl'> = {}): McpServer {
  const client = new Saasrectory(options), hasKey = !!options.apiKey;
  const server = new McpServer({ name: 'saasrectory', title: 'Saasrectory', version: VERSION, websiteUrl: SITE }, { instructions: instructions(hasKey) });

  for (const tool of TOOLS) {
    if (tool.needs && !hasKey) continue;
    const write = tool.needs === 'write';
    server.registerTool(tool.name, {
      title: tool.title, description: tool.description, inputSchema: fromJsonSchema<Args>(tool.inputSchema as JsonSchemaType),
      annotations: { readOnlyHint: !write, openWorldHint: false, ...(write && tool.hints) },
    }, async (input): Promise<CallToolResult> => {
      try {
        const data = await tool.run(client, input ?? {}) as Record<string, unknown>;
        return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false };
      } catch (e) {
        // A refusal by the site's rules is an answer the model can act on, not a protocol failure.
        return { content: [{ type: 'text', text: explain(e) }], isError: true };
      }
    });
  }

  server.registerPrompt('find_alternative', {
    title: 'Find an alternative to a product',
    description: 'Finds products to use instead of one you name, and compares the best few.',
    argsSchema: args({ product: { type: 'string', description: 'The product to replace, like "Intercom".' }, needs: { type: 'string', description: 'What matters to you: budget, platform, a feature. Optional.' } }, ['product']),
  }, ({ product, needs }) => say(
    `Find me an alternative to ${product} on Saasrectory.${needs ? ` What matters to me: ${needs}.` : ''}\n\n`
    + `1. Call get_alternatives with the product's slug: its name in lowercase with dashes (for example "intercom"). If nothing comes back, call search_products with words that describe what ${product} does.\n`
    + '2. Pick the 2 to 4 that fit best and call compare_products with their slugs.\n'
    + '3. Answer with a short table (pricing, platforms, rating, votes) and one recommendation with the reason. Link each product\'s listing_url. Use only what the tools returned; say so when a fact is missing.',
  ));

  if (hasKey) server.registerPrompt('draft_listing', {
    title: 'Draft my listing from my website',
    description: 'Reads your product\'s website and creates a draft listing from it. Nothing goes public: you finish the launch on the site.',
    argsSchema: args({ url: { type: 'string', description: 'Your product\'s website, like https://example.com.' } }, ['url']),
  }, ({ url }) => say(
    `Draft a Saasrectory listing for my product at ${url}.\n\n`
    + '1. Read the website with whatever web tool you have. If you have none, ask me for the name, a one-line tagline, what it does, who it is for and how it is priced.\n'
    + '2. Call list_my_products. If one of my listings already has this website, update it with update_draft instead of making a second one.\n'
    + '3. Call list_categories and pick the closest category.\n'
    + '4. Show me the fields you plan to send (name, tagline, description, category, pricing, tags, pitch) and wait for my go-ahead.\n'
    + '5. Call create_draft. Then call set_intro with a 300 to 700 word Markdown introduction, and set_faq with up to 5 questions a buyer would ask, answered only from the website.\n'
    + '6. Give me the manage_url from the answer: that is where I pick a plan and a launch day and submit it.\n\n'
    + 'Write only what the website supports. No invented numbers, customers or claims.',
  ));

  return server;
}
