import type { ToolId } from './sources.ts';

export function normalizeUrl(raw: string): string {
  const url = new URL(raw.trim());
  url.hash = '';
  url.hostname = url.hostname.toLowerCase();
  url.protocol = 'https:';
  const params = [...url.searchParams.entries()]
    .filter(([key]) => !key.toLowerCase().startsWith('utm_'))
    .sort(([a], [b]) => a.localeCompare(b) || 0);
  url.search = '';
  for (const [key, value] of params) url.searchParams.append(key, value);
  if (url.pathname.length > 1) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }
  return url.toString();
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Prefer a stable guid. Fall back to the link with tracking params removed. */
export function canonicalFor(guid: string | null, link: string): string {
  const id = guid?.trim() ?? '';
  if (id) {
    return isHttpUrl(id) ? normalizeUrl(id) : id;
  }
  return normalizeUrl(link);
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
