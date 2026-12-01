import type { ToolId } from './sources.ts';

function cleanHttps(url: URL): string {
  url.hash = '';
  const params = [...url.searchParams.entries()]
    .filter(([key]) => !key.toLowerCase().startsWith('utm_'))
    .sort(([a], [b]) => a.localeCompare(b) || 0);
  url.search = '';
  for (const [key, value] of params) url.searchParams.append(key, value);
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString();
}

/**
 * https URL on an allowed host. http is upgraded to https only when the host
 * is already allowed. javascript: and every other host are rejected as-is.
 */
export function officialHttpsUrl(raw: string, allowedHosts: readonly string[]): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.username !== '' || url.password !== '') return null;
  const host = url.hostname.toLowerCase();
  if (!allowedHosts.some((allowed) => allowed.toLowerCase() === host)) return null;
  if (url.protocol === 'http:') url.protocol = 'https:';
  if (url.protocol !== 'https:') return null;
  return cleanHttps(url);
}

/**
 * Link first, then a guid that is itself an https URL on an allowed host.
 * A non-URL guid is not a source_url, and an invalid link is never returned raw.
 */
export function sourceUrlFor(
  link: string,
  guid: string | null,
  allowedHosts: readonly string[],
): string | null {
  const fromLink = officialHttpsUrl(link, allowedHosts);
  if (fromLink) return fromLink;
  if (!guid) return null;
  return officialHttpsUrl(guid, allowedHosts);
}

/** Non-URL guids stay as ids. URL guids must pass the same host check or are ignored. */
export function canonicalIdentity(
  guid: string | null,
  sourceUrl: string,
  allowedHosts: readonly string[],
): string {
  const id = guid?.trim() ?? '';
  if (!id) return sourceUrl;
  try {
    new URL(id);
  } catch {
    return id;
  }
  return officialHttpsUrl(id, allowedHosts) ?? sourceUrl;
}

export function claudeCanonical(dateIso: string, title: string): string {
  const norm = title.toLowerCase().replace(/\s+/g, ' ').trim();
  return `claude-release:${dateIso}:${norm}`;
}

export async function sourceKey(toolId: ToolId, canonical: string): Promise<string> {
  const data = new TextEncoder().encode(`${toolId}\n${canonical}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  const hex = [...new Uint8Array(buf)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `${toolId}:${hex.slice(0, 24)}`;
}
