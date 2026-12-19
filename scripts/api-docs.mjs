// Writes docs/api.md from openapi.json. `--check` fails when the file on disk is out of date (CI runs it).
import { readFileSync, writeFileSync } from 'node:fs';

const spec = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'));
const out = new URL('../docs/api.md', import.meta.url);
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const name = (ref) => ref.split('/').pop();
const anchor = (s) => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');

/** A schema as a short type: a link for a named one, else its JSON type with any allowed values. */
function type(s) {
  if (!s) return '';
  if (s.$ref) return `[${name(s.$ref)}](#${name(s.$ref).toLowerCase()})`;
  if (s.enum) return s.enum.map((v) => `\`${v}\``).join(', ');
  if (s.type === 'array') return `array of ${type(s.items) || 'values'}`;
  if (s.oneOf || s.anyOf) return (s.oneOf ?? s.anyOf).map(type).join(' or ');
  if (s.type === 'object' && s.properties) return `{ ${Object.entries(s.properties).map(([k, v]) => `${k}: ${type(v)}`).join('; ')} }`;
  const limits = [s.minLength !== undefined && `min ${s.minLength}`, s.maxLength !== undefined && `max ${s.maxLength}`, s.minimum !== undefined && `from ${s.minimum}`, s.maximum !== undefined && `to ${s.maximum}`, s.maxItems !== undefined && `up to ${s.maxItems}`].filter(Boolean);
  return [Array.isArray(s.type) ? s.type.join(' or ') : s.type ?? 'any', s.format, ...limits].filter(Boolean).join(', ');
}

function fields(s, required = s.required ?? []) {
  const rows = Object.entries(s.properties ?? {}).map(([k, v]) => `| \`${k}\`${required.includes(k) ? ' (required)' : ''} | ${cell(type(v))} | ${cell(v.description)} |`);
  return rows.length ? ['| Field | Type | Notes |', '| --- | --- | --- |', ...rows].join('\n') : '';
}

const lines = [
  `# ${spec.info.title} reference`, '',
  '<!-- Generated from openapi.json by scripts/api-docs.mjs. Do not edit by hand: run `npm run docs`. -->', '',
  spec.info.description, '',
  `Base URL: \`${spec.servers[0].url}\``, '',
  `Authentication: \`Authorization: Bearer <key>\`. ${spec.components.securitySchemes.bearer.description}`, '',
  'Errors come back as JSON in the [Error](#error) shape, with the HTTP status saying what kind.', '',
];

for (const tag of spec.tags) {
  lines.push(`## ${tag.name}`, '');
  if (tag.description) lines.push(tag.description, '');
  for (const [path, item] of Object.entries(spec.paths)) for (const m of METHODS) {
    const op = item[m];
    if (!op || !op.tags.includes(tag.name)) continue;
    const open = (op.security ?? spec.security).some((s) => Object.keys(s).length === 0);
    lines.push(`### ${op.summary}`, '', `\`${m.toUpperCase()} ${path}\``, '', open ? 'No key needed.' : m === 'get' ? 'Needs a key.' : 'Needs a key with the write scope.', '');
    if (op.description) lines.push(op.description, '');
    const params = [...(item.parameters ?? []), ...(op.parameters ?? [])];
    if (params.length) lines.push('| Parameter | In | Type | Notes |', '| --- | --- | --- | --- |', ...params.map((p) => `| \`${p.name}\`${p.required ? ' (required)' : ''} | ${p.in} | ${cell(type(p.schema))} | ${cell(p.description)} |`), '');
    const body = op.requestBody?.content?.['application/json']?.schema;
    if (body) {
      lines.push(`Body: ${type(body) || 'JSON object'}${body.required && body.$ref ? `. Required: ${body.required.map((r) => `\`${r}\``).join(', ')}` : ''}`, '');
      if (!body.$ref && fields(body)) lines.push(fields(body), '');
    }
    lines.push('| Status | Meaning | Body |', '| --- | --- | --- |', ...Object.entries(op.responses).map(([code, r]) => `| ${code} | ${cell(r.description)} | ${cell(type(r.content?.['application/json']?.schema))} |`), '');
  }
}

lines.push('## Webhook deliveries', '');
for (const hook of Object.values(spec.webhooks ?? {})) lines.push(hook.post.description, '', `Body: ${type(hook.post.requestBody.content['application/json'].schema)}. See [webhooks.md](webhooks.md).`, '');

lines.push('## Objects', '');
for (const [k, s] of Object.entries(spec.components.schemas)) {
  lines.push(`### ${k}`, '');
  if (s.description) lines.push(s.description, '');
  lines.push(fields(s) || type(s), '');
}

const text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
if (process.argv.includes('--check')) {
  let now = ''; try { now = readFileSync(out, 'utf8'); } catch { /* missing counts as out of date */ }
  if (now !== text) { console.error('docs/api.md is out of date. Run: npm run docs'); process.exit(1); }
} else writeFileSync(out, text);
