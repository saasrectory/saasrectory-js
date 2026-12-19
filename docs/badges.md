# Badges

Every listing has badges it can show on its own site or in a README. A badge is an SVG picture that links back to the listing, and the numbers on it update by themselves.

```
https://saasrectory.com/badge/<slug>?type=<kind>            light
https://saasrectory.com/badge/<slug>?type=<kind>&theme=dark dark
```

## Kinds

| Kind | Shows | How to earn it |
| --- | --- | --- |
| `featured` | Featured on Saasrectory | Every listing has it |
| `upvotes` | Live upvote count | Every listing has it |
| `rating` | Review count and average | Every listing has it |
| `toprated` | Top rated | An average of 4.5 or higher across at least 5 reviews |
| `day` | Product of the day, with the place and date | First, second or third on the board for the day you launch or relaunch |
| `winner` | Weekly battle place | Top three of a weekly battle |
| `month` | Product of the month | The most upvoted launch of a calendar month |
| `year` | Product of the year | The most upvoted launch of a calendar year |
| `category` | Category leader | The most upvotes in a category with at least three products |
| `soon` | Launching soon, with the date | An approved launch that has not started |
| `promoted` | Featured launch | A launch on the Featured plan |
| `verified` | Verified listing | A badge on your site that passes the daily check |
| `uptime` | Uptime of your MCP server or API over 30 days | 7 days of checks and 99% or better |

Asking for a kind the listing has not earned returns the plain `featured` badge at the same width, so a page keeps its shape. Days, weeks, months and years keep the result they closed with: later votes do not change a past winner.

`GET https://saasrectory.com/api/v1/badges/<slug>` lists the kinds a listing has earned.

## Ways to embed

HTML:

```html
<a href="https://saasrectory.com/p/acme" target="_blank" rel="noopener"><img src="https://saasrectory.com/badge/acme?type=upvotes" alt="Upvote us on Saasrectory" width="244" height="54" /></a>
```

Markdown, for a README:

```md
[![Upvote us on Saasrectory](https://saasrectory.com/badge/acme?type=upvotes)](https://saasrectory.com/p/acme)
```

JavaScript, a plain link that a small script turns into the badge:

```html
<a href="https://saasrectory.com/p/acme" data-saasrectory-badge="upvotes">Upvote us on Saasrectory</a><script async src="https://saasrectory.com/badge/embed.js"></script>
```

The CLI prints any of them, and a React form as well:

```sh
saasrectory badge acme --kind upvotes --format markdown
saasrectory badge acme --list
```

## The daily check

A free launch needs a badge on your own site, in a link to your listing. It is checked every day. GitHub marks README links `nofollow`, so a README badge alone does not count: keep one on your site too.
