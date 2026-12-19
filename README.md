# Saasrectory developer tools

[![CI](https://github.com/saasrectory/saasrectory-js/actions/workflows/ci.yml/badge.svg)](https://github.com/saasrectory/saasrectory-js/actions/workflows/ci.yml)

Open-source tools for the [Saasrectory](https://saasrectory.com) API: a directory of SaaS products that people and AI agents can read and makers can manage from code. Docs are in [`docs/`](docs) and at <https://saasrectory.com/developers>.

| Package | Folder | What it is | Install |
| --- | --- | --- | --- |
| `@saasrectory/sdk` | [`packages/sdk`](packages/sdk) | Typed JavaScript and TypeScript client, with webhook verification | `npm install @saasrectory/sdk` |
| `saasrectory` | [`packages/cli`](packages/cli) | Command-line tool for the same API, with JSON output for agents | `npm install -g saasrectory` |
| `@saasrectory/mcp` | [`packages/mcp`](packages/mcp) | Local MCP server, for clients that cannot use the remote one at `https://saasrectory.com/api/mcp` | `npx -y @saasrectory/mcp` |

## Docs

- [Getting started](docs/getting-started.md)
- [API reference](docs/api.md), generated from `openapi.json`
- [Webhooks](docs/webhooks.md)
- [MCP server](docs/mcp.md)
- [Badges](docs/badges.md)

## The API description

[`openapi.json`](openapi.json) is a copy of the OpenAPI 3.1 description the SDK's types were written from. The live copy is at <https://saasrectory.com/api/v1/openapi.json>; when the two differ, the live one is right.

## Working on this repository

Needs Node 20 or newer.

```sh
npm ci
npm run typecheck
npm test        # offline, against a stubbed fetch
npm run build
npm run docs     # rewrites docs/api.md from openapi.json
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Releases

Pushing a tag like `v0.1.0` runs `.github/workflows/release.yml`. It tests, builds and publishes every package to npm from GitHub Actions with [provenance](https://docs.npmjs.com/generating-provenance-statements), so each release on npm links back to the commit and workflow run that built it. Nothing is published from a laptop.

## License

[MIT](LICENSE)
