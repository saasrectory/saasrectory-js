// The fields of a listing, as components.schemas.ProductInput in the API description (openapi.json at the repository root) has them.
// A test fails when the two differ; copy them from there again when it does.

export type Schema = Record<string, unknown>;

export const productInput: Record<string, Schema> = {
  name: {"type":"string","description":"Product name, 2 to 40 characters."},
  tagline: {"type":"string","description":"One line, 10 to 80 characters."},
  description: {"type":"string","description":"Up to 2000 characters."},
  url: {"type":"string","description":"The product website, a full http(s) address. An approved listing has to stay on the same site.","format":"uri"},
  category: {"type":"string","enum":["AI","Analytics","Community","Customer Support","Developer Tools","E-commerce","Finance","HR","Marketing","No-Code","Productivity","Sales","Security"]},
  niche: {"type":"string","description":"The narrow kind of tool inside its category, up to 40 characters."},
  pricing: {"type":"string","enum":["Free","Freemium","Paid","Open Source"]},
  price_from: {"type":"string","description":"Starting price as free text, like $19/month. Up to 24 characters."},
  tags: {"type":"array","items":{"type":"string"},"description":"Up to 8 free-form tags. They are lowercased and turned into slugs."},
  platforms: {"type":"array","items":{"type":"string","enum":["Web","iOS","iPad","Android","Mac","Windows","Linux","CLI","Browser extension","VS Code extension","JetBrains plugin","Slack app","Teams app","Discord bot","Figma plugin","WordPress plugin","Shopify app","Apple Watch","Vision Pro","API","SDK","MCP server","Self-hosted"]},"description":"Where it runs."},
  integrations: {"type":"array","items":{"type":"string"},"description":"Other tools it connects to, up to 12."},
  stack: {"type":"array","items":{"type":"string"},"description":"What it is built with, up to 12."},
  video: {"type":"string","description":"A YouTube, Vimeo or Loom share link, or empty."},
  links: {"type":"object","description":"Extra links by kind, https only. Sending links replaces all of them. Kinds: docs, changelog, x, linkedin, github, discord, youtube, instagram, tiktok, facebook, threads, bluesky, reddit, telegram, producthunt, mastodon.","additionalProperties":{"type":"string","format":"uri"}},
  competitors: {"type":"array","items":{"type":"string"},"description":"Names of products it competes with, up to 6."},
  pitch: {"type":"object","description":"The short answers a buyer scans first.","properties":{"problem":{"type":"string","description":"What hurts, up to 90 characters."},"solution":{"type":"string","description":"How the product fixes it, up to 90 characters."},"audience":{"type":"string","description":"Who it is for, up to 90 characters."},"use_cases":{"type":"array","items":{"type":"string"},"description":"Up to 6, 60 characters each."},"features":{"type":"array","items":{"type":"string"},"description":"Up to 10, 80 characters each."}}},
  company: {"type":"object","description":"Who is behind the product.","properties":{"name":{"type":"string","description":"Up to 80 characters."},"founded":{"type":"string","description":"A year, like 2021."},"size":{"type":"string","enum":["","Just me","2 to 10","11 to 50","51 to 200","201 to 500","501 to 1,000","Over 1,000"]},"city":{"type":"string","description":"City."},"country":{"type":"string","description":"Country."},"email":{"type":"string","description":"Company email. Only the maker reads it back."},"phone":{"type":"string","description":"With country code. Only the maker reads it back."},"address":{"type":"string","description":"Street address. Only the maker reads it back."}}},
  support_email: {"type":"string","description":"Where buyers ask for help. Only the maker reads it back."},
};

export const faqInput: Schema = {"type":"array","maxItems":10,"description":"Up to 10 questions with answers. Sending the list replaces the old one.","items":{"type":"object","required":["q","a"],"properties":{"q":{"type":"string","description":"The question, 8 to 160 characters."},"a":{"type":"string","description":"The answer, 20 to 800 characters."}}}};
