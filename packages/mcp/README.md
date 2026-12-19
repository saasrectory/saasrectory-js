# @saasrectory/mcp

An MCP server that gives an AI assistant the [Saasrectory](https://saasrectory.com) directory of SaaS products: search it, compare products, find alternatives, see the day's launches, and, with an API key, draft and edit your own listing.

It runs on your machine over stdio and calls the public Saasrectory API. There is also a hosted server at `https://saasrectory.com/api/mcp` with the same tools; use that one when your client can connect to a URL, and this package when it can only start a local command.

> Not on npm yet, and the package name is not final. Until it is published, `npx -y @saasrectory/mcp` will not work: [build it from this repository](#build-from-source) and use `node /path/to/packages/mcp/dist/bin.js` as the command instead.

Needs Node 20 or newer.

## Tools

No key needed:

| Tool | What it does |
| --- | --- |
| `search_products` | Search live products by words, category, tag, pricing, platform, or whether they have an MCP server, CLI or API |
| `get_product` | One product in full |
| `list_launches` | The launch board of one day |
| `list_categories` | Every category with its product count |
| `get_alternatives` | What to use instead of a product, listed here or not (`intercom`) |
| `compare_products` | 2 to 4 products side by side |
| `list_mcp_servers`, `list_clis`, `list_apis` | Products that ship an MCP server, a command-line tool or a public API |

Only when `SAASRECTORY_API_KEY` is set:

| Tool | What it does |
| --- | --- |
| `list_my_products` | Your own listings at every stage |
| `create_draft` | Make a draft listing. It is not public until you finish the launch on the site |
| `update_draft` | Edit one of your listings |
| `set_tags`, `set_faq`, `set_intro` | Replace a listing's tags, its questions and answers, or its long Markdown introduction |
| `vote` | Upvote a product, or take the upvote back |

Every tool carries the read-only or write annotation, so a client can ask before a write.

Prompts: `find_alternative` (a product, and optionally what matters to you) and, with a key, `draft_listing` (your website's address). The server has no resources.

## API key

Reading needs no key. To use the write tools, make a key at <https://saasrectory.com/me/api> and pass it as the `SAASRECTORY_API_KEY` environment variable. Give it the write scope if the assistant should create or change anything. The key stays on your machine and is sent only to `saasrectory.com`.

## Set it up

Each client below has two options: **local** starts this package, **hosted** connects to `https://saasrectory.com/api/mcp`. Pick one. To leave the key out, drop the `env` or header part.

### Claude Code

Local:

```sh
claude mcp add --transport stdio saasrectory -- npx -y @saasrectory/mcp
# with a key
claude mcp add --env SAASRECTORY_API_KEY=sr_live_your_key --transport stdio saasrectory -- npx -y @saasrectory/mcp
```

Hosted:

```sh
claude mcp add --transport http saasrectory https://saasrectory.com/api/mcp
# with a key
claude mcp add --transport http saasrectory https://saasrectory.com/api/mcp --header "Authorization: Bearer sr_live_your_key"
```

Add `--scope project` to write it to the project's `.mcp.json` for your whole team, or `--scope user` for all your projects. The same as a `.mcp.json` file, which reads the key from your environment:

```json
{
  "mcpServers": {
    "saasrectory": { "command": "npx", "args": ["-y", "@saasrectory/mcp"], "env": { "SAASRECTORY_API_KEY": "${SAASRECTORY_API_KEY:-}" } }
  }
}
```

```json
{
  "mcpServers": {
    "saasrectory": { "type": "http", "url": "https://saasrectory.com/api/mcp" }
  }
}
```

### Claude Desktop

Local: open `claude_desktop_config.json` and add the server, then restart Claude Desktop.

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "saasrectory": {
      "command": "npx",
      "args": ["-y", "@saasrectory/mcp"],
      "env": { "SAASRECTORY_API_KEY": "sr_live_your_key" }
    }
  }
}
```

Claude's docs suggest pinning a version, like `@saasrectory/mcp@0.1.0`, so an update never arrives unseen.

Hosted: this is not set in the file. Go to Settings > Connectors > Add > Add custom connector and paste `https://saasrectory.com/api/mcp`. The same steps work on claude.ai. We know of no place in that form for an API key, so expect the hosted server to be read-only there and use the local setup for the write tools.

### Cursor

Local: add to `.cursor/mcp.json` in a project, or `~/.cursor/mcp.json` for every project.

```json
{
  "mcpServers": {
    "saasrectory": { "command": "npx", "args": ["-y", "@saasrectory/mcp"], "env": { "SAASRECTORY_API_KEY": "sr_live_your_key" } }
  }
}
```

Hosted (Cursor takes `url` with no `type`):

```json
{
  "mcpServers": {
    "saasrectory": { "url": "https://saasrectory.com/api/mcp", "headers": { "Authorization": "Bearer ${env:SAASRECTORY_API_KEY}" } }
  }
}
```

One-click install links, without a key. Paste one into the browser's address bar:

```
cursor://anysphere.cursor-deeplink/mcp/install?name=saasrectory&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBzYWFzcmVjdG9yeS9tY3AiXX0%3D
cursor://anysphere.cursor-deeplink/mcp/install?name=saasrectory&config=eyJ1cmwiOiJodHRwczovL3NhYXNyZWN0b3J5LmNvbS9hcGkvbWNwIn0%3D
```

The first is local, the second hosted.

### VS Code

Local:

```sh
code --add-mcp '{"name":"saasrectory","type":"stdio","command":"npx","args":["-y","@saasrectory/mcp"]}'
```

Hosted:

```sh
code --add-mcp '{"name":"saasrectory","type":"http","url":"https://saasrectory.com/api/mcp"}'
```

Or in `.vscode/mcp.json`. The top-level key is `servers`, not `mcpServers`:

```json
{
  "servers": {
    "saasrectory": { "type": "stdio", "command": "npx", "args": ["-y", "@saasrectory/mcp"], "env": { "SAASRECTORY_API_KEY": "${input:saasrectory-key}" } }
  },
  "inputs": [
    { "type": "promptString", "id": "saasrectory-key", "description": "Saasrectory API key", "password": true }
  ]
}
```

```json
{
  "servers": {
    "saasrectory": { "type": "http", "url": "https://saasrectory.com/api/mcp" }
  }
}
```

Install links, without a key (local, then hosted):

```
vscode:mcp/install?%7B%22name%22%3A%22saasrectory%22%2C%22type%22%3A%22stdio%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40saasrectory%2Fmcp%22%5D%7D
vscode:mcp/install?%7B%22name%22%3A%22saasrectory%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fsaasrectory.com%2Fapi%2Fmcp%22%7D
```

### Any other client

Local, for a client that starts a command:

- command: `npx`
- arguments: `-y @saasrectory/mcp`
- environment: `SAASRECTORY_API_KEY` (optional)
- transport: stdio

Hosted, for a client that connects to a URL:

- URL: `https://saasrectory.com/api/mcp`
- transport: Streamable HTTP. There is no SSE endpoint and no OAuth
- header: `Authorization: Bearer sr_live_your_key` (optional)

Most clients that read a JSON file take the `mcpServers` shape shown under Claude Desktop.

### What was checked

The Claude Code commands and `.mcp.json`, the Claude Desktop file and connector steps, the Cursor `cursor://` link and `mcp.json`, and the VS Code `code --add-mcp` command, `vscode:` link and `servers` key follow each vendor's documentation as read in December 2026. Not confirmed there:

- the `inputs` block with `${input:...}` in the VS Code file, written from memory of the VS Code docs;
- the `https://cursor.com/en/install-mcp?name=...&config=...` wrapper that many READMEs use for a Cursor button, which is why it is not offered above;
- whether a custom connector in Claude Desktop or claude.ai can send an API key;
- any of these against a published package: none of the commands was run in its client, since the package is not on npm.

## Local or hosted

Both offer the same tools with the same names, descriptions and inputs. The differences:

- The local server checks a call's arguments against the tool's schema before it calls the API. An argument the schema does not name, or a value outside a list, comes back as an error result without a request being made.
- The local server offers the write tools only when a key is set. The hosted one always lists them and refuses a call that comes without a key.
- The local server speaks the MCP revisions its SDK does, over stdio. It writes protocol messages to stdout and nothing else; its one startup line and any error go to stderr.

Each tool call is one request to the API and counts toward its rate limit, which is higher with a key. `compare_products` makes one request per product. When the API refuses a call, the tool returns its message as an error result, for the assistant to act on.

## Use it as a library

```ts
import { createServer } from '@saasrectory/mcp';

const server = createServer({ apiKey: process.env.SAASRECTORY_API_KEY }); // an McpServer from @modelcontextprotocol/server
await server.connect(transport);
```

## Build from source

```sh
git clone <this repository> && cd saasrectory-js
npm ci
npm run build -w @saasrectory/mcp
node packages/mcp/dist/bin.js   # waits for a client on stdin; Ctrl+C to stop
```

## MCP Registry

[`server.json`](server.json) describes this package and the hosted server for the [official MCP Registry](https://registry.modelcontextprotocol.io). It validates against the registry's `2025-12-11` schema. It is not submitted. Before it can be:

- the package has to be on npm, with the `mcpName` in `package.json` equal to the `name` in `server.json`;
- the name `com.saasrectory/mcp` needs the registry's proof that the publisher controls `saasrectory.com`. The publishing steps themselves were not checked for this README;
- a `repository` entry should be added once this repository has a public address.

## License

[MIT](LICENSE)

## Pointing at another server

Set `SAASRECTORY_API_URL` to use a different API address, such as a local copy of the site (`http://localhost:3000/api/v1`). Leave it unset for saasrectory.com.
