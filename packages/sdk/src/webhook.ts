import type { WebhookEvent } from './types.js';

/** The header the signature arrives in. */
export const SIGNATURE_HEADER = 'Saasrectory-Signature';

/**
 * Checks a webhook delivery and returns its event, or null when the signature is wrong, malformed or too old.
 * The header reads `t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body" with the webhook's secret>`.
 * Pass the body exactly as it arrived (the raw text, not parsed and re-serialised JSON).
 * Uses Web Crypto, so it runs in Node 20+, Deno, Bun and edge runtimes.
 */
export async function verifyWebhook(body: string, signatureHeader: string | null | undefined, secret: string, toleranceSeconds = 300): Promise<WebhookEvent | null> {
  const parts = (signatureHeader ?? '').split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const; });
  const t = parts.find(([k]) => k === 't')?.[1];
  if (!secret || !t || !/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > toleranceSeconds) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const data = enc.encode(`${t}.${body}`);
  for (const [k, hex] of parts) {
    if (k !== 'v1' || !/^[0-9a-f]{64}$/.test(hex)) continue;
    const signature = Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16));
    // subtle.verify compares in constant time.
    if (await crypto.subtle.verify('HMAC', key, signature, data)) {
      try { return JSON.parse(body) as WebhookEvent; } catch { return null; }
    }
  }
  return null;
}
