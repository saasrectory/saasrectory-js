# Saasrectory API reference

<!-- Generated from openapi.json by scripts/api-docs.mjs. Do not edit by hand: run `npm run docs`. -->

Read the Saasrectory catalog and manage your own listings. JSON only. Reads work without a key at 30 requests a minute per address; with a key the limit is 120 a minute per key. Every answer carries RateLimit-Limit, RateLimit-Remaining and RateLimit-Reset (seconds). Keys are made at https://saasrectory.com/me/api. Cookies are never read.

Base URL: `https://saasrectory.com/api/v1`

Authentication: `Authorization: Bearer <key>`. A key from https://saasrectory.com/me/api, starting with sr_live_. Scopes: read, or read and write.

Errors come back as JSON in the [Error](#error) shape, with the HTTP status saying what kind.

## Catalog

Public reads.

### Where the docs, this description and the MCP server are

`GET /`

No key needed.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { name: string; version: string; docs: string, uri; openapi: string, uri; mcp: string, uri } |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### This description

`GET /openapi.json`

No key needed.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | object |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Search and list live products

`GET /products`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `q` | query | string, max 80 | Words to find. Each must start a word in the name, tagline, category, description, a tag or an add-on. |
| `category` | query | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` | Only this category. |
| `tag` | query | string | Only listings with this tag. |
| `pricing` | query | `Free`, `Freemium`, `Paid`, `Open Source` | Only this pricing model. |
| `platform` | query | `Web`, `iOS`, `iPad`, `Android`, `Mac`, `Windows`, `Linux`, `CLI`, `Browser extension`, `VS Code extension`, `JetBrains plugin`, `Slack app`, `Teams app`, `Discord bot`, `Figma plugin`, `WordPress plugin`, `Shopify app`, `Apple Watch`, `Vision Pro`, `API`, `SDK`, `MCP server`, `Self-hosted` | Only listings that run here. |
| `has` | query | `mcp`, `cli`, `api` | Only listings with this developer add-on. |
| `sort` | query | `trending`, `new`, `votes`, `rating` | Order. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### One product

`GET /products/{slug}`

No key needed.

A live listing, with its competitors. With the maker's own key it answers at any stage, as OwnProduct.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [Product](#product) or [OwnProduct](#ownproduct) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Reviews of a product, most helpful first

`GET /products/{slug}/reviews`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Review](#review); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### What is offered instead of a product

`GET /products/{slug}/alternatives`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | A listing's slug, or the slug of a product that is not listed here, like intercom. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); name: string; listed: boolean } |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Every category with how many live listings it has

`GET /categories`

No key needed.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of { name: string; count: integer } } |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Tags in use, most used first

`GET /tags`

No key needed.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of { tag: string; count: integer } } |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### One day's launch board, best first

`GET /launches`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `day` | query | string, date | A UTC day like 2026-01-31. Default: today. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); day: string, date } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### The top 50 members by XP

`GET /leaderboard`

No key needed.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Member](#member) } |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Live listings with an MCP server, most upvoted first

`GET /mcp-servers`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `category` | query | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` | Only this category. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Live listings with a command-line tool, most upvoted first

`GET /clis`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `category` | query | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` | Only this category. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Live listings with a public API, most upvoted first

`GET /apis`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `category` | query | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` | Only this category. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Product](#product); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### The badges a live product has earned

`GET /badges/{slug}`

No key needed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of { type: `featured`, `upvotes`, `rating`, `toprated`, `day`, `winner`, `month`, `year`, `category`, `soon`, `promoted`, `verified`; name: string; image_url: string, uri; image_url_dark: string, uri }; slug: string } |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

## Account

The key's owner.

### Who the key belongs to

`GET /me`

Needs a key.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { handle: string; profile_url: string, uri; xp: integer; level: integer; level_name: string; scopes: array of `read`, `write` } |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Your own listings at every stage, newest first

`GET /me/products`

Needs a key.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [OwnProduct](#ownproduct) } |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

## Listings

Changes to your own listings, and votes and reviews.

### Create a draft

`POST /products`

Needs a key with the write scope.

Makes a draft, exactly as the site's submit form does. It goes live only after the maker picks a plan and a day, verifies the badge or pays, and submits on the site (manage_url). The API offers no way around those steps.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `Idempotency-Key` | header | string | Any string up to 200 characters. A repeat of the same POST with the same key within 24 hours gets the first answer back and changes nothing. |

Body: [ProductInput](#productinput). Required: `name`, `tagline`, `url`, `category`, `pricing`

| Status | Meaning | Body |
| --- | --- | --- |
| 201 | The draft | [OwnProduct](#ownproduct) |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Edit your listing

`PATCH /products/{slug}`

Needs a key with the write scope.

Fields left out keep their value. A launch in review cannot be edited. Edits to an approved listing pass the wording and domain checks before they are saved.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

Body: [ProductInput](#productinput)

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [OwnProduct](#ownproduct) |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Review a product

`POST /products/{slug}/reviews`

Needs a key with the write scope.

One review per member and product, and not of your own product. A second one answers 409.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |
| `Idempotency-Key` | header | string | Any string up to 200 characters. A repeat of the same POST with the same key within 24 hours gets the first answer back and changes nothing. |

Body: [ReviewInput](#reviewinput)

| Status | Meaning | Body |
| --- | --- | --- |
| 201 | The review | [Review](#review) |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 409 | You already reviewed this product. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Replace your listing's tags

`PUT /products/{slug}/tags`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

Body: { tags: array of string }

| Field | Type | Notes |
| --- | --- | --- |
| `tags` (required) | array of string | Up to 8 free-form tags. They are lowercased and turned into slugs. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { tags: array of string } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Replace your listing's long introduction

`PUT /products/{slug}/intro`

Needs a key with the write scope.

Markdown, up to 8,000 characters. An empty string removes it.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

Body: { intro: string, max 8000 }

| Field | Type | Notes |
| --- | --- | --- |
| `intro` (required) | string, max 8000 |  |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { intro: string } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Replace your listing's questions and answers

`PUT /products/{slug}/faq`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

Body: { faq: array of { q: string; a: string } }

| Field | Type | Notes |
| --- | --- | --- |
| `faq` (required) | array of { q: string; a: string } | Up to 10 questions with answers. Sending the list replaces the old one. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { faq: array of { q: string; a: string } } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Replace your listing's developer add-ons

`PUT /products/{slug}/connect`

Needs a key with the write scope.

A part left out or sent empty is removed.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

Body: [Connect](#connect)

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { connect: [Connect](#connect) } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Upvote a product

`POST /products/{slug}/vote`

Needs a key with the write scope.

One vote per member. Voting twice changes nothing.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |
| `Idempotency-Key` | header | string | Any string up to 200 characters. A repeat of the same POST with the same key within 24 hours gets the first answer back and changes nothing. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [Vote](#vote) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Take your upvote back

`DELETE /products/{slug}/vote`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `slug` (required) | path | string | The listing's slug. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [Vote](#vote) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

## Webhooks

### Your webhooks

`GET /webhooks`

Needs a key.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Webhook](#webhook) } |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Add a webhook

`POST /webhooks`

Needs a key with the write scope.

Up to 5. The answer is the only time the secret is shown.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `Idempotency-Key` | header | string | Any string up to 200 characters. A repeat of the same POST with the same key within 24 hours gets the first answer back and changes nothing. |

Body: [WebhookInput](#webhookinput). Required: `url`, `events`

| Status | Meaning | Body |
| --- | --- | --- |
| 201 | The webhook, with its secret | [Webhook](#webhook) |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### One webhook

`GET /webhooks/{id}`

Needs a key.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `id` (required) | path | integer | The webhook's id. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [Webhook](#webhook) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Change a webhook, turn it on or off, or rotate its secret

`PATCH /webhooks/{id}`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `id` (required) | path | integer | The webhook's id. |

Body: [WebhookInput](#webhookinput)

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | [Webhook](#webhook) |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Delete a webhook

`DELETE /webhooks/{id}`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `id` (required) | path | integer | The webhook's id. |

| Status | Meaning | Body |
| --- | --- | --- |
| 204 | Deleted |  |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### Send a ping event now

`POST /webhooks/{id}/test`

Needs a key with the write scope.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `id` (required) | path | integer | The webhook's id. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { delivered: boolean; status: integer or null; error: string or null } |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 403 | The key lacks the write scope, or the listing is not yours. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 422 | The site's own rules refused it. The message says why. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

### A webhook's latest 200 deliveries, newest first

`GET /webhooks/{id}/deliveries`

Needs a key.

| Parameter | In | Type | Notes |
| --- | --- | --- | --- |
| `id` (required) | path | integer | The webhook's id. |
| `limit` | query | integer, from 1, to 100 | Rows per page. |
| `cursor` | query | string | next_cursor from the page before. |

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | OK | { data: array of [Delivery](#delivery); next_cursor: string or null } |
| 400 | A parameter or the body is malformed. | [Error](#error) |
| 401 | The key is missing, wrong or revoked. | [Error](#error) |
| 404 | No such thing, or not visible to you. | [Error](#error) |
| 429 | Too many requests. See Retry-After. | [Error](#error) |

## Webhook deliveries

Signed in the Saasrectory-Signature header: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body" with the webhook's secret>. Answer 2xx within 5 seconds. Anything else is tried again: 6 tries over about a day.

Body: [WebhookEvent](#webhookevent). See [webhooks.md](webhooks.md).

## Objects

### Error

| Field | Type | Notes |
| --- | --- | --- |
| `error` (required) | { code: `invalid_json`, `invalid_parameter`, `invalid_cursor`, `invalid_key`, `key_required`, `scope_required`, `forbidden`, `not_found`, `method_not_allowed`, `conflict`, `idempotency_in_progress`, `idempotency_key_reused`, `too_large`, `refused`, `rate_limited`, `internal`; message: string } |  |

### Product

A live listing as anyone may see it.

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | string | The listing's identifier in every path. |
| `listing_url` | string, uri | The listing on the site. |
| `maker` | string | The maker's handle. |
| `name` | string | Product name, 2 to 40 characters. |
| `tagline` | string | One line, 10 to 80 characters. |
| `description` | string | Up to 2000 characters. |
| `url` | string, uri | The product website, a full http(s) address. An approved listing has to stay on the same site. |
| `category` | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` |  |
| `niche` | string | The narrow kind of tool inside its category, up to 40 characters. |
| `pricing` | `Free`, `Freemium`, `Paid`, `Open Source` |  |
| `price_from` | string | Starting price as free text, like $19/month. Up to 24 characters. |
| `tags` | array of string | Up to 8 free-form tags. They are lowercased and turned into slugs. |
| `platforms` | array of `Web`, `iOS`, `iPad`, `Android`, `Mac`, `Windows`, `Linux`, `CLI`, `Browser extension`, `VS Code extension`, `JetBrains plugin`, `Slack app`, `Teams app`, `Discord bot`, `Figma plugin`, `WordPress plugin`, `Shopify app`, `Apple Watch`, `Vision Pro`, `API`, `SDK`, `MCP server`, `Self-hosted` | Where it runs. |
| `integrations` | array of string | Other tools it connects to, up to 12. |
| `stack` | array of string | What it is built with, up to 12. |
| `video` | string | A YouTube, Vimeo or Loom share link, or empty. |
| `links` | object | Extra links by kind, https only. Sending links replaces all of them. Kinds: docs, changelog, x, linkedin, github, discord, youtube, instagram, tiktok, facebook, threads, bluesky, reddit, telegram, producthunt, mastodon. |
| `competitors` | array of string | Names of products it competes with, up to 6. |
| `pitch` | { problem: string; solution: string; audience: string; use_cases: array of string; features: array of string } | The short answers a buyer scans first. |
| `company` | { name: string; founded: string; size: ``, `Just me`, `2 to 10`, `11 to 50`, `51 to 200`, `201 to 500`, `501 to 1,000`, `Over 1,000`; city: string; country: string } | Who is behind the product. |
| `uptime` | { mcp: object or null; api: object or null } | On one listing and in the hub lists only. Uptime and response time of the listing's MCP server and API, checked every 5 minutes from one server. Each is null until it has been checked. |
| `logo_url` | string, uri or null |  |
| `screenshots` | array of string | Screenshot images. |
| `intro` | string | The long introduction, in Markdown (headings, lists, bold, italic, links, quotes, code). Empty when there is none. |
| `faq` | array of { q: string; a: string } | Up to 10 questions with answers. Sending the list replaces the old one. |
| `connect` | { mcp: { name: string; registry: string; url: string; transport: `streamable-http`, `sse`; runner: `npx`, `uvx`, `bunx`, `docker`; pkg: string; args: array of string; env: array of string; auth: `none`, `api-key`, `bearer`, `oauth`; header: string; tools: array of { name: string; description: string }; toolsReadAt: integer or null; resources: integer or null; prompts: integer or null; repo: string; docs: string; license: string; official: boolean }; cli: { bin: string; installs: array of { via: `npm`, `pnpm`, `brew`, `curl`, `pip`, `pipx`, `uv`, `cargo`, `go`, `docker`, `winget`, `scoop`; id: string }; repo: string; docs: string; examples: array of { command: string; description: string } }; api: { docs: string; baseUrl: string; schemaUrl: string; style: `rest`, `graphql`, `grpc`, `websocket`; auth: array of `none`, `apiKey`, `bearer`, `basic`, `oauth2`; sdks: array of { language: string; url: string }; rateLimit: string; sandbox: boolean; freeTier: boolean; webhooks: boolean; statusUrl: string } } | Developer add-ons. Field names inside are camelCase, as the site stores them. Every address must be public https. Never send a real key or token: name the variable or header. |
| `deal` | { text: string; code: string } or null |  |
| `featured` | boolean |  |
| `votes` | integer |  |
| `review_count` | integer |  |
| `rating` | number | Average of 1 to 5, or 0 with no reviews. |
| `launched_at` | string, date-time or null |  |
| `relaunched_at` | string, date-time or null |  |

### OwnProduct

A listing as its maker sees it, at any stage.

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | string | The listing's identifier in every path. |
| `listing_url` | string, uri | The listing on the site. |
| `maker` | string | The maker's handle. |
| `name` | string | Product name, 2 to 40 characters. |
| `tagline` | string | One line, 10 to 80 characters. |
| `description` | string | Up to 2000 characters. |
| `url` | string, uri | The product website, a full http(s) address. An approved listing has to stay on the same site. |
| `category` | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` |  |
| `niche` | string | The narrow kind of tool inside its category, up to 40 characters. |
| `pricing` | `Free`, `Freemium`, `Paid`, `Open Source` |  |
| `price_from` | string | Starting price as free text, like $19/month. Up to 24 characters. |
| `tags` | array of string | Up to 8 free-form tags. They are lowercased and turned into slugs. |
| `platforms` | array of `Web`, `iOS`, `iPad`, `Android`, `Mac`, `Windows`, `Linux`, `CLI`, `Browser extension`, `VS Code extension`, `JetBrains plugin`, `Slack app`, `Teams app`, `Discord bot`, `Figma plugin`, `WordPress plugin`, `Shopify app`, `Apple Watch`, `Vision Pro`, `API`, `SDK`, `MCP server`, `Self-hosted` | Where it runs. |
| `integrations` | array of string | Other tools it connects to, up to 12. |
| `stack` | array of string | What it is built with, up to 12. |
| `video` | string | A YouTube, Vimeo or Loom share link, or empty. |
| `links` | object | Extra links by kind, https only. Sending links replaces all of them. Kinds: docs, changelog, x, linkedin, github, discord, youtube, instagram, tiktok, facebook, threads, bluesky, reddit, telegram, producthunt, mastodon. |
| `competitors` | array of string | Names of products it competes with, up to 6. |
| `pitch` | { problem: string; solution: string; audience: string; use_cases: array of string; features: array of string } | The short answers a buyer scans first. |
| `company` | { name: string; founded: string; size: ``, `Just me`, `2 to 10`, `11 to 50`, `51 to 200`, `201 to 500`, `501 to 1,000`, `Over 1,000`; city: string; country: string; email: string; phone: string; address: string } | Who is behind the product. |
| `uptime` | { mcp: object or null; api: object or null } | On one listing and in the hub lists only. Uptime and response time of the listing's MCP server and API, checked every 5 minutes from one server. Each is null until it has been checked. |
| `logo_url` | string, uri or null |  |
| `screenshots` | array of string | Screenshot images. |
| `intro` | string | The long introduction, in Markdown (headings, lists, bold, italic, links, quotes, code). Empty when there is none. |
| `faq` | array of { q: string; a: string } | Up to 10 questions with answers. Sending the list replaces the old one. |
| `connect` | { mcp: { name: string; registry: string; url: string; transport: `streamable-http`, `sse`; runner: `npx`, `uvx`, `bunx`, `docker`; pkg: string; args: array of string; env: array of string; auth: `none`, `api-key`, `bearer`, `oauth`; header: string; tools: array of { name: string; description: string }; toolsReadAt: integer or null; resources: integer or null; prompts: integer or null; repo: string; docs: string; license: string; official: boolean }; cli: { bin: string; installs: array of { via: `npm`, `pnpm`, `brew`, `curl`, `pip`, `pipx`, `uv`, `cargo`, `go`, `docker`, `winget`, `scoop`; id: string }; repo: string; docs: string; examples: array of { command: string; description: string } }; api: { docs: string; baseUrl: string; schemaUrl: string; style: `rest`, `graphql`, `grpc`, `websocket`; auth: array of `none`, `apiKey`, `bearer`, `basic`, `oauth2`; sdks: array of { language: string; url: string }; rateLimit: string; sandbox: boolean; freeTier: boolean; webhooks: boolean; statusUrl: string } } | Developer add-ons. Field names inside are camelCase, as the site stores them. Every address must be public https. Never send a real key or token: name the variable or header. |
| `deal` | { text: string; code: string } or null |  |
| `featured` | boolean |  |
| `votes` | integer |  |
| `review_count` | integer |  |
| `rating` | number | Average of 1 to 5, or 0 with no reviews. |
| `launched_at` | string, date-time or null |  |
| `relaunched_at` | string, date-time or null |  |
| `support_email` | string |  |
| `state` | `draft`, `changes`, `review`, `scheduled`, `live`, `hidden` | draft: not submitted. changes: sent back by a moderator. review: with a moderator. scheduled: approved, not started. live. hidden: badge missing past the grace period. |
| `plan` | `free`, `launch`, `featured` |  |
| `badge_verified` | boolean |  |
| `reject_reason` | string |  |
| `created_at` | string, date-time or null |  |
| `manage_url` | string, uri | Where the maker picks a plan and a day, verifies the badge or pays, and submits. None of that can be done through the API. |

### ProductInput

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Product name, 2 to 40 characters. |
| `tagline` | string | One line, 10 to 80 characters. |
| `description` | string | Up to 2000 characters. |
| `url` | string, uri | The product website, a full http(s) address. An approved listing has to stay on the same site. |
| `category` | `AI`, `Analytics`, `Community`, `Customer Support`, `Developer Tools`, `E-commerce`, `Finance`, `HR`, `Marketing`, `No-Code`, `Productivity`, `Sales`, `Security` |  |
| `niche` | string | The narrow kind of tool inside its category, up to 40 characters. |
| `pricing` | `Free`, `Freemium`, `Paid`, `Open Source` |  |
| `price_from` | string | Starting price as free text, like $19/month. Up to 24 characters. |
| `tags` | array of string | Up to 8 free-form tags. They are lowercased and turned into slugs. |
| `platforms` | array of `Web`, `iOS`, `iPad`, `Android`, `Mac`, `Windows`, `Linux`, `CLI`, `Browser extension`, `VS Code extension`, `JetBrains plugin`, `Slack app`, `Teams app`, `Discord bot`, `Figma plugin`, `WordPress plugin`, `Shopify app`, `Apple Watch`, `Vision Pro`, `API`, `SDK`, `MCP server`, `Self-hosted` | Where it runs. |
| `integrations` | array of string | Other tools it connects to, up to 12. |
| `stack` | array of string | What it is built with, up to 12. |
| `video` | string | A YouTube, Vimeo or Loom share link, or empty. |
| `links` | object | Extra links by kind, https only. Sending links replaces all of them. Kinds: docs, changelog, x, linkedin, github, discord, youtube, instagram, tiktok, facebook, threads, bluesky, reddit, telegram, producthunt, mastodon. |
| `competitors` | array of string | Names of products it competes with, up to 6. |
| `pitch` | { problem: string; solution: string; audience: string; use_cases: array of string; features: array of string } | The short answers a buyer scans first. |
| `company` | { name: string; founded: string; size: ``, `Just me`, `2 to 10`, `11 to 50`, `51 to 200`, `201 to 500`, `501 to 1,000`, `Over 1,000`; city: string; country: string; email: string; phone: string; address: string } | Who is behind the product. |
| `support_email` | string | Where buyers ask for help. Only the maker reads it back. |

### Review

| Field | Type | Notes |
| --- | --- | --- |
| `id` | integer |  |
| `author` | string |  |
| `rating` | integer, from 1, to 5 |  |
| `title` | string |  |
| `body` | string |  |
| `pros` | string |  |
| `cons` | string |  |
| `reply` | string or null |  |
| `scores` | { ease: integer or null; value: integer or null; support: integer or null } |  |
| `helpful_count` | integer |  |
| `created_at` | string, date-time or null |  |

### ReviewInput

| Field | Type | Notes |
| --- | --- | --- |
| `rating` (required) | integer, from 1, to 5 |  |
| `title` | string | Up to 100 characters. |
| `body` (required) | string | 20 to 3000 characters. |
| `pros` | string | Up to 300 characters. |
| `cons` | string | Up to 300 characters. |
| `ease` | integer, from 1, to 5 |  |
| `value` | integer, from 1, to 5 |  |
| `support` | integer, from 1, to 5 |  |

### Connect

Developer add-ons. Field names inside are camelCase, as the site stores them. Every address must be public https. Never send a real key or token: name the variable or header.

| Field | Type | Notes |
| --- | --- | --- |
| `mcp` | { name: string; registry: string; url: string; transport: `streamable-http`, `sse`; runner: `npx`, `uvx`, `bunx`, `docker`; pkg: string; args: array of string; env: array of string; auth: `none`, `api-key`, `bearer`, `oauth`; header: string; tools: array of { name: string; description: string }; toolsReadAt: integer or null; resources: integer or null; prompts: integer or null; repo: string; docs: string; license: string; official: boolean } | An MCP server. Needs url or pkg. |
| `cli` | { bin: string; installs: array of { via: `npm`, `pnpm`, `brew`, `curl`, `pip`, `pipx`, `uv`, `cargo`, `go`, `docker`, `winget`, `scoop`; id: string }; repo: string; docs: string; examples: array of { command: string; description: string } } | A command-line tool. Needs bin and at least one install. |
| `api` | { docs: string; baseUrl: string; schemaUrl: string; style: `rest`, `graphql`, `grpc`, `websocket`; auth: array of `none`, `apiKey`, `bearer`, `basic`, `oauth2`; sdks: array of { language: string; url: string }; rateLimit: string; sandbox: boolean; freeTier: boolean; webhooks: boolean; statusUrl: string } | A public API. Needs docs. |

### Webhook

| Field | Type | Notes |
| --- | --- | --- |
| `id` | integer |  |
| `url` | string, uri |  |
| `events` | array of `product.submitted`, `product.approved`, `product.rejected`, `product.launched`, `product.updated`, `review.created`, `comment.created`, `vote.milestone`, `badge.verified`, `badge.lapsed`, `payment.received`, `endpoint.down`, `endpoint.recovered` |  |
| `enabled` | boolean |  |
| `failures` | integer | Failed tries in a row. At 20 the webhook is turned off. |
| `disabled_at` | string, date-time or null |  |
| `created_at` | string, date-time or null |  |
| `secret` | string | The signing secret. Present only in the answer to creating the webhook or rotating its secret. |

### WebhookInput

| Field | Type | Notes |
| --- | --- | --- |
| `url` | string, uri | A public https address. Redirects are not followed. |
| `events` | array of `product.submitted`, `product.approved`, `product.rejected`, `product.launched`, `product.updated`, `review.created`, `comment.created`, `vote.milestone`, `badge.verified`, `badge.lapsed`, `payment.received`, `endpoint.down`, `endpoint.recovered` |  |
| `enabled` | boolean | PATCH only. true turns a webhook back on and clears its failure count. |
| `rotate_secret` | boolean | PATCH only. true makes a new secret and returns it once. |

### Delivery

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | The event id, also sent in the Saasrectory-Event-Id header. |
| `type` | string |  |
| `attempts` | integer |  |
| `delivered_at` | string, date-time or null |  |
| `next_attempt_at` | string, date-time or null |  |
| `last_status` | integer or null |  |
| `last_error` | string or null |  |
| `created_at` | string, date-time or null |  |

### WebhookEvent

The body POSTed to a webhook.

| Field | Type | Notes |
| --- | --- | --- |
| `id` (required) | string |  |
| `type` (required) | `product.submitted`, `product.approved`, `product.rejected`, `product.launched`, `product.updated`, `review.created`, `comment.created`, `vote.milestone`, `badge.verified`, `badge.lapsed`, `payment.received`, `endpoint.down`, `endpoint.recovered`, `ping` |  |
| `created` (required) | integer | Unix seconds. |
| `data` (required) | object | product { slug, name, status, url } plus what the event adds: outcome, launch_at, reason, review, comment, votes and milestone, or plan and amount_cents. |

### Vote

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | string |  |
| `voted` | boolean |  |
| `votes` | integer |  |

### Member

| Field | Type | Notes |
| --- | --- | --- |
| `rank` | integer |  |
| `handle` | string |  |
| `profile_url` | string, uri |  |
| `xp` | integer |  |
| `level` | integer |  |
| `level_name` | string |  |
| `upvotes` | integer |  |
| `reviews` | integer |  |
| `comments` | integer |  |
| `submissions` | integer |  |
| `podiums` | integer |  |
| `streak` | integer |  |
