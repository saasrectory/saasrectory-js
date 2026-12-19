# Contributing

Issues and pull requests are welcome.

- Run `npm ci`, then `npm run typecheck`, `npm test` and `npm run build` before you open a pull request. CI runs the same on Node 20 and 22.
- Tests must run offline. Stub `fetch`; never call the live API from a test.
- The SDK has no runtime dependencies. Please keep it that way.
- `docs/api.md` is generated. After `openapi.json` changes, run `npm run docs`; CI fails when it is out of date.
- The SDK follows `openapi.json`. If the API itself looks wrong or is missing something, open an issue: the API lives in a different codebase and cannot be changed here.
- Never put an API key, webhook secret or token in code, tests, issues or logs. Use made-up values like `sr_live_test`.
