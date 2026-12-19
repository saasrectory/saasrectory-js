# Saasrectory developer tools

Open-source tools for the [Saasrectory](https://saasrectory.com) API. Docs: <https://saasrectory.com/developers>.

| Package | Folder | What it is | State |
| --- | --- | --- | --- |
| `@saasrectory/sdk` | [`packages/sdk`](packages/sdk) | Typed JavaScript and TypeScript client, with webhook verification | Built, not yet on npm |
| `saasrectory` | [`packages/cli`](packages/cli) | Command-line tool for the same API, with JSON output for agents | Built, not yet on npm |
| `@saasrectory/mcp` | [`packages/mcp`](packages/mcp) | Local MCP server, for clients that cannot use the remote one at `https://saasrectory.com/api/mcp` | Built, not yet on npm |

The package names are not final and none is published yet. Until they are, build from this repository.

## The API description

[`openapi.json`](openapi.json) is a copy of the OpenAPI 3.1 description the SDK's types were written from. The live copy is at <https://saasrectory.com/api/v1/openapi.json>; when the two differ, the live one is right.

## Working on this repository

Needs Node 20 or newer.

```sh
npm ci
npm run typecheck
npm test        # offline, against a stubbed fetch
npm run build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Releases

Pushing a tag like `v0.1.0` runs `.github/workflows/release.yml`, which publishes every public package to npm with provenance. It needs one repository secret:

- `NPM_TOKEN`: an npm automation token that may publish these packages.

Before the first release, add a `repository` field pointing at this GitHub repository to each package's `package.json`. npm refuses a provenance publish without one that matches.

## License

[MIT](LICENSE)
