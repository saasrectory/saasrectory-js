import type { BadgeType, McpAddOn } from '@saasrectory/sdk';

// What the site's badge builder and listing pages hand out, kept character for character the same.
// When the site changes a snippet, change it here too.

export const SITE = 'https://saasrectory.com';

/** Every badge kind with its alt text and fixed width. The first three belong to every listing; the rest are earned. */
export const BADGES: Record<BadgeType, { name: string; alt: string; w: number }> = {
  featured: { name: 'Listed', alt: 'Featured on Saasrectory', w: 186 },
  upvotes: { name: 'Live upvotes', alt: 'Upvote us on Saasrectory', w: 244 },
  rating: { name: 'Reviews', alt: 'Our reviews on Saasrectory', w: 244 },
  toprated: { name: 'Top rated', alt: 'Top rated on Saasrectory', w: 244 },
  day: { name: 'Product of the day', alt: 'Product of the day on Saasrectory', w: 256 },
  winner: { name: 'Weekly battle', alt: 'Weekly battle podium on Saasrectory', w: 244 },
  month: { name: 'Product of the month', alt: 'Product of the month on Saasrectory', w: 268 },
  year: { name: 'Product of the year', alt: 'Product of the year on Saasrectory', w: 268 },
  category: { name: 'Category leader', alt: 'Most upvoted in our category on Saasrectory', w: 296 },
  soon: { name: 'Launching soon', alt: 'Launching soon on Saasrectory', w: 244 },
  promoted: { name: 'Featured launch', alt: 'Featured launch on Saasrectory', w: 200 },
  verified: { name: 'Verified listing', alt: 'Verified listing on Saasrectory', w: 244 },
  uptime: { name: 'Uptime', alt: 'Our uptime, checked by Saasrectory', w: 276 },
};
export const BADGE_KINDS = Object.keys(BADGES) as BadgeType[];
export const BADGE_FORMATS = ['html', 'markdown', 'js', 'jsx', 'url'] as const;
export type BadgeFormat = (typeof BADGE_FORMATS)[number];

/** One badge in every form a maker can paste. All but the bare image URL link back to the listing. */
export function badgeEmbeds(slug: string, kind: BadgeType, dark: boolean): Record<BadgeFormat, string> {
  const href = `${SITE}/p/${slug}`, src = `${SITE}/badge/${slug}?type=${kind}${dark ? '&theme=dark' : ''}`, { alt, w } = BADGES[kind];
  return {
    html: `<a href="${href}" target="_blank" rel="noopener"><img src="${src}" alt="${alt}" width="${w}" height="54" /></a>`,
    markdown: `[![${alt}](${src})](${href})`,
    js: `<a href="${href}" data-saasrectory-badge="${kind}"${dark ? ' data-theme="dark"' : ''}>${alt}</a><script async src="${SITE}/badge/embed.js"></script>`,
    jsx: `<a href="${href}" target="_blank" rel="noopener"><img src="${src}" alt="${alt}" width={${w}} height={54} /></a>`,
    url: src,
  };
}

export const MCP_CLIENTS = { 'claude-code': 'Claude Code', 'claude-desktop': 'Claude Desktop', cursor: 'Cursor', vscode: 'VS Code', other: 'Other clients' } as const;
export type McpClient = keyof typeof MCP_CLIENTS;
export interface Install { group: 'Remote' | 'Local'; client: McpClient; where: string; code: string }

/** Quotes a value for a POSIX shell only when it needs it. */
const sh = (s: string): string => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", `'\\''`)}'`);
const json = (v: unknown): string => JSON.stringify(v, null, 2);
/** What a reader swaps for their own value. */
const blank = (env: string): string => `YOUR_${env.replace(/^YOUR_/, '')}`;

/** Setup for each client, from a listing's MCP add-on: a remote set when it has an address, a local set when it has a package. */
export function mcpInstalls(m: McpAddOn, fallbackName: string): Install[] {
  const name = m.name || fallbackName, out: Install[] = [];
  if (m.url) {
    const type = m.transport === 'sse' ? 'sse' : 'http';
    const header = m.auth === 'bearer' ? ['Authorization', 'Bearer YOUR_TOKEN'] as const : m.auth === 'api-key' && m.header ? [m.header, 'YOUR_API_KEY'] as const : null;
    const headers = header && { headers: { [header[0]]: header[1] } };
    out.push(
      { group: 'Remote', client: 'claude-code', where: 'Run in a terminal', code: `claude mcp add --transport ${type} ${name} ${sh(m.url)}${header ? ` --header "${header[0]}: ${header[1]}"` : ''}` },
      { group: 'Remote', client: 'cursor', where: '.cursor/mcp.json', code: json({ mcpServers: { [name]: { url: m.url, ...headers } } }) },
      { group: 'Remote', client: 'vscode', where: '.vscode/mcp.json', code: json({ servers: { [name]: { type, url: m.url, ...headers } } }) },
      { group: 'Remote', client: 'other', where: '.mcp.json', code: json({ mcpServers: { [name]: { type, url: m.url, ...headers } } }) },
    );
  }
  if (m.pkg) {
    const vars = m.env ?? [], runner = m.runner || 'npx';
    const env = vars.length > 0 && { env: Object.fromEntries(vars.map((e) => [e, blank(e)])) };
    // Docker reads each named variable from the client's environment; the other runners get them from the client directly.
    const args = runner === 'docker' ? ['run', '-i', '--rm', ...vars.flatMap((e) => ['-e', e]), m.pkg, ...(m.args ?? [])] : [...(runner === 'npx' ? ['-y'] : []), m.pkg, ...(m.args ?? [])];
    const server = { command: runner, args, ...env };
    out.push(
      { group: 'Local', client: 'claude-code', where: 'Run in a terminal', code: `claude mcp add ${vars.map((e) => `--env ${e}=${blank(e)} `).join('')}--transport stdio ${name} -- ${[runner, ...args].map(sh).join(' ')}` },
      { group: 'Local', client: 'claude-desktop', where: 'claude_desktop_config.json', code: json({ mcpServers: { [name]: server } }) },
      { group: 'Local', client: 'cursor', where: '.cursor/mcp.json', code: json({ mcpServers: { [name]: server } }) },
      { group: 'Local', client: 'vscode', where: '.vscode/mcp.json', code: json({ servers: { [name]: { type: 'stdio', ...server } } }) },
      { group: 'Local', client: 'other', where: '.mcp.json', code: json({ mcpServers: { [name]: server } }) },
    );
  }
  return out;
}
