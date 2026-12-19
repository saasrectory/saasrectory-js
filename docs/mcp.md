# MCP server

Saasrectory speaks the Model Context Protocol, so an AI assistant can search the directory, compare products, find alternatives and, with your key, manage your listing.

## Hosted

```
https://saasrectory.com/api/mcp
```

Streamable HTTP, stateless. Nothing to install. Reading needs no key; to let the assistant change your listing, send your API key as `Authorization: Bearer sr_live_...`.

```sh
claude mcp add --transport http saasrectory https://saasrectory.com/api/mcp
```

## Local

For clients that only start a local command:

```sh
npx -y @saasrectory/mcp
```

Set `SAASRECTORY_API_KEY` in the client's config to add the write tools. Setup for Claude Code, Claude Desktop, Cursor and VS Code is in the [package README](../packages/mcp#set-it-up).

## Tools

| Tool | Key | What it does |
| --- | --- | --- |
| `search_products` | no | Search live products by words, category, tag, pricing, platform, or add-on |
| `get_product` | no | One product in full |
| `list_launches` | no | The launch board of one day |
| `list_categories` | no | Every category with its product count |
| `get_alternatives` | no | What to use instead of a product |
| `compare_products` | no | 2 to 4 products side by side |
| `list_mcp_servers`, `list_clis`, `list_apis` | no | Products that ship an MCP server, a CLI or a public API |
| `list_my_products` | yes | Your listings at every stage |
| `create_draft` | yes | Make a draft listing. It is not public until you finish the launch on the site |
| `update_draft` | yes | Edit one of your listings |
| `set_tags`, `set_faq`, `set_intro` | yes | Replace a listing's tags, its questions and answers, or its long Markdown introduction |
| `vote` | yes | Upvote a product, or take the upvote back |

Both servers offer the same tools. The differences between them are in the [package README](../packages/mcp#local-or-hosted).

## Listing your own MCP server

A listing can carry an MCP server, a CLI and an API as add-ons. Set them on the site or with `PUT /products/{slug}/connect`. Listed servers appear at <https://saasrectory.com/mcp>, are checked every 5 minutes, and show their uptime and response time.
