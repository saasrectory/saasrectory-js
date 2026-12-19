# saasrectory

The [Saasrectory](https://saasrectory.com) directory from a terminal: search it, manage your own listing, print badges, and set up webhooks. Built on [`@saasrectory/sdk`](../sdk), with no other dependency. Needs Node 20 or newer.

> Not on npm yet, and the package name is not final. Until it is published, build it from this repository: `npm ci && npm run build`, then run `node packages/cli/dist/bin.js`.

```sh
npm install -g saasrectory
saasrectory search crm
```

`saasr` is a shorter name for the same command.

## Signing in

Searching and reading need no key. Changing anything does: make a key at <https://saasrectory.com/me/api>.

```sh
saasrectory login                          # asks for the key without showing it
saasrectory login --with-token < key.txt   # reads it from standard input, for scripts
saasrectory whoami                         # whose key it is, its scopes, where it came from
saasrectory logout                         # deletes the stored key
```

`login` checks the key with the API, then stores it in `~/.config/saasrectory/config.json` (or `$XDG_CONFIG_HOME`, or `%APPDATA%` on Windows) with permissions `0600`. No command prints the key.

To skip the file, set `SAASRECTORY_API_KEY`. It wins over the stored key.

## Every command

Put the command first, then its arguments and options. `saasrectory <command> --help` explains each one with examples.

### Finding products

```sh
saasrectory search "email api" --pricing Freemium --has api --sort votes
saasrectory search --category AI --tag open-source --platform Web --limit 100
saasrectory show acme                      # one listing; your own also before it is live
saasrectory launches --day 2026-01-31      # one UTC day's launch board; default today
saasrectory categories                     # every category and its listing count
saasrectory tags                           # tags in use, most used first
saasrectory alternatives intercom          # works for products that are not listed too
```

`search` filters: `--category`, `--tag`, `--pricing` (Free, Freemium, Paid, "Open Source"), `--platform`, `--has` (mcp, cli, api), `--sort` (trending, new, votes, rating).

Lists come a page at a time: `--limit` is 1 to 100 (default 20). When there is more, the output ends with the `--cursor` to pass for the next page.

### The developer hubs

```sh
saasrectory mcp --category "Developer Tools"   # products with an MCP server
saasrectory clis                               # products with a command-line tool
saasrectory apis --limit 50                    # products with a public API
```

### Installing a listed MCP server

```sh
saasrectory mcp install acme                        # every client
saasrectory mcp install acme --client claude-code   # one of: claude-code, claude-desktop, cursor, vscode, other
```

It prints the same snippets as the product's listing page: a command for Claude Code, a config file for the others. Placeholders like `YOUR_API_KEY` are yours to fill in. It prints; it does not change any file.

### Your own listing

```sh
saasrectory mine                                    # your listings and their state
saasrectory draft create --file listing.json
saasrectory draft create --from-url https://acme.com --category "Developer Tools" --pricing Freemium
saasrectory draft update acme --file changes.json
saasrectory draft update acme --tagline "Invoices that send themselves"
saasrectory tags set acme invoicing,open-source     # replaces the tags; "" removes them all
saasrectory intro set acme --file intro.md          # the long introduction, in Markdown
saasrectory faq set acme --file faq.json            # [{ "q": "...", "a": "..." }]
saasrectory connect set acme --file connect.json    # { "mcp": {...}, "cli": {...}, "api": {...} }
```

A draft needs `name`, `tagline`, `url`, `category` and `pricing`. When one is missing, `draft create` sends nothing, says which, and exits 2. A minimal `listing.json`:

```json
{ "name": "Acme", "tagline": "Invoices that send themselves", "url": "https://acme.com", "category": "Finance", "pricing": "Freemium" }
```

The other fields (`description`, `tags`, `platforms`, `links`, `pitch`, `company` and more) are in the [API docs](https://saasrectory.com/developers). `--name`, `--tagline`, `--url`, `--category` and `--pricing` win over the file. `--file -` reads standard input.

`--from-url` reads the page's own `<title>` and description tags to fill `name`, `tagline`, `description` and `url`. It cannot guess the category or the pricing, and it finds nothing on a page that builds those tags with scripts.

A draft made here is the same as one made on the site: it goes live only after you pick a plan and submit it at the `manage_url` the command prints. Logos and screenshots are added there too.

`connect.json` describes your MCP server, command-line tool and API. A part left out is removed. Never put a real key or token in it; name the variable or header. For example:

```json
{
  "mcp": { "url": "https://mcp.acme.com/mcp", "auth": "api-key", "header": "X-API-Key", "pkg": "@acme/mcp", "runner": "npx", "env": ["ACME_API_KEY"] },
  "cli": { "bin": "acme", "installs": [{ "via": "npm", "id": "acme-cli" }] },
  "api": { "docs": "https://acme.com/docs/api", "style": "rest", "auth": ["bearer"] }
}
```

### Voting

```sh
saasrectory vote acme
saasrectory unvote acme
```

### Badges

```sh
saasrectory badge acme                                    # the HTML for the "Featured on" badge
saasrectory badge acme --kind upvotes --format markdown   # for a README
saasrectory badge acme --kind day --format jsx --dark
saasrectory badge acme --list                             # the kinds this product has earned
```

| Option | Values |
| --- | --- |
| `--format` | `html` (default), `markdown`, `js`, `jsx`, `url` |
| `--kind` | `featured` (default), `upvotes`, `rating`, `toprated`, `day`, `winner`, `month`, `year`, `category`, `soon`, `promoted`, `verified`, `uptime` |
| `--dark` | the badge for dark pages |

The snippets are the ones the site's badge builder gives. Printing one needs no key and no network; only `--list` asks the API. Every listing has `featured`, `upvotes` and `rating`. The rest are earned, and an unearned kind draws the plain listing badge.

`js` is a plain link that a small script turns into the badge. `url` is the picture alone, which only counts as your badge inside a link to your listing. GitHub marks README links nofollow, so keep one badge on your own site for the daily check.

### Webhooks

```sh
saasrectory webhooks list
saasrectory webhooks add https://acme.com/hooks/saasrectory --events product.approved,review.created
saasrectory webhooks test 3              # sends a ping; exits 1 when it was not delivered
saasrectory webhooks deliveries 3 --limit 50
saasrectory webhooks remove 3
```

`webhooks add` prints the signing secret once. Store it then; verify deliveries with `verifyWebhook` from `@saasrectory/sdk`.

Event types: `product.submitted`, `product.approved`, `product.rejected`, `product.launched`, `product.updated`, `review.created`, `comment.created`, `vote.milestone`, `badge.verified`, `badge.lapsed`, `payment.received`, `endpoint.down`, `endpoint.recovered`.

### The API description

```sh
saasrectory openapi                      # prints https://saasrectory.com/api/v1/openapi.json
curl -s "$(saasrectory openapi)" | jq .paths
```

## Using it from an agent

- Set `SAASRECTORY_API_KEY` in the environment. Nothing then reads or writes a config file.
- Add `--json` to every command. Standard output is then one JSON document and nothing else.
- Nothing ever waits for input unless standard input is a terminal. `login` without one exits 2 and says to use `--with-token`.
- Branch on the exit code, then on `error.code`.

What `--json` prints:

| Command | Standard output |
| --- | --- |
| `search`, `mcp`, `clis`, `apis`, `webhooks deliveries` | `{ "data": [...], "next_cursor": "..." or null }` |
| `launches`, `categories`, `tags`, `alternatives`, `mine`, `webhooks list`, `badge --list` | `{ "data": [...] }`, plus `day`, or `name` and `listed`, or `slug` |
| `show`, `draft create`, `draft update` | the product |
| `tags set`, `intro set`, `faq set`, `connect set`, `vote`, `unvote`, `webhooks add`, `webhooks test` | the API's answer: `{ "tags" }`, `{ "intro" }`, `{ "faq" }`, `{ "connect" }`, `{ "slug", "voted", "votes" }`, the webhook with its `secret`, `{ "delivered", "status", "error" }` |
| `badge` | `{ "slug", "kind", "format", "dark", "snippet", "image_url", "listing_url" }` |
| `mcp install` | `{ "slug", "name", "data": [{ "group", "client", "where", "code" }] }` |
| `whoami` | the member, plus `key_source`: `"env"` or `"file"` |
| `login`, `logout`, `webhooks remove`, `openapi` | `{ "handle", "scopes", "config_file" }`, `{ "removed", "env_key_set" }`, `{ "removed", "id" }`, `{ "openapi", "docs", "mcp" }` |

Where the output is the API's answer, its fields are the ones in the [OpenAPI description](https://saasrectory.com/api/v1/openapi.json).

On failure, standard output is empty and standard error holds one line:

```json
{"error":{"code":"not_found","message":"Product not found","status":404}}
```

| Exit code | Meaning | `error.code` examples |
| --- | --- | --- |
| 0 | Done | |
| 1 | Failed: the site's rules refused it, the network is down, a webhook test was not delivered | `refused`, `conflict`, `network_error`, `fetch_failed` |
| 2 | Wrong usage: a bad or missing argument, or a parameter the API rejected | `usage`, `missing_fields`, `invalid_parameter` |
| 3 | No key, a wrong key, or the key may not do that | `key_required`, `invalid_key`, `scope_required`, `forbidden` |
| 4 | Not found | `not_found` |
| 5 | Rate limited; `error.retry_after` is in seconds | `rate_limited` |

A `missing_fields` error also carries `missing` (the field names) and `draft` (what was read so far), so an agent can fill the gaps and try again.

Reads, and writes that are safe to repeat, are retried up to twice on a rate limit, a server error or a network failure. A rate limit that asks for more than 60 seconds fails at once with exit 5.

For a client that speaks MCP, the server at `https://saasrectory.com/api/mcp` offers the same operations as tools.

## Colour

Headings are bold on a terminal. Set `NO_COLOR` to turn that off; piped output never has colour.

## Not in this version

Reviews, the member leaderboard, editing a webhook after it is made, fetching every page in one call, and `webhooks listen` have no command yet. All but the last are in the SDK.

## License

[MIT](LICENSE)

## Pointing at another server

Set `SAASRECTORY_API_URL` to use a different API address, such as a local copy of the site (`http://localhost:3000/api/v1`). Leave it unset for saasrectory.com.
