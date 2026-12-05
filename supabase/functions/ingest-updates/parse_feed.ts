import type { FeedCategory, ToolId } from './sources.ts';
import { stripHtml, unwrapCdata } from './text.ts';
import { inWindow } from './window.ts';

export type FeedItem = {
  toolId: ToolId;
  title: string;
  body: string;
  link: string;
  guid: string | null;
  publishedAt: Date;
};

export type FeedPage = {
  /** Items inside the window that also match the category, when one is set. */
  items: FeedItem[];
  /** In-window items before the category filter. A zero stops feed pagination. */
  inWindow: number;
};

function blocks(xml: string, tag: string): string[] {
  const re = new RegExp(`<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${tag}>`, 'gi');
  return [...xml.matchAll(re)].map((match) => match[1]);
}

function tagText(block: string, names: string[]): string | null {
  for (const name of names) {
    const re = new RegExp(
      `<(?:[\\w.-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}>`,
      'i',
    );
    const match = block.match(re);
    if (!match) continue;
    const text = stripHtml(unwrapCdata(match[1]));
    if (text) return text;
  }
  return null;
}

function attr(attrs: string, name: string): string | null {
  const re = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = attrs.match(re);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function feedLink(block: string): string | null {
  const closed = tagText(block, ['link']);
  if (closed && /^https?:\/\//i.test(closed)) return closed;

  const tags = [...block.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?>/gi)];
  let fallback: string | null = null;
  for (const tag of tags) {
    const href = attr(tag[1], 'href');
    if (!href) continue;
    const rel = attr(tag[1], 'rel');
    if (!rel || rel === 'alternate') return href;
    fallback ??= href;
  }
  return fallback;
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function categories(block: string): FeedCategory[] {
  const re = /<(?:[\w.-]+:)?category\b([^>]*)>([\s\S]*?)<\/(?:[\w.-]+:)?category>/gi;
  const found: FeedCategory[] = [];
  for (const match of block.matchAll(re)) {
    const value = stripHtml(unwrapCdata(match[2]));
    if (!value) continue;
    found.push({ domain: attr(match[1], 'domain') ?? '', value });
  }
  return found;
}

function selected(found: FeedCategory[], category?: FeedCategory): boolean {
  if (!category) return true;
  const domain = category.domain.toLowerCase();
  return found.some((cat) => cat.domain.toLowerCase() === domain && cat.value === category.value);
}

function itemFromBlock(block: string, toolId: ToolId, now: Date): FeedItem | null {
  const title = tagText(block, ['title']);
  const link = feedLink(block);
  const guid = tagText(block, ['guid', 'id']);
  const published = parseDate(tagText(block, ['published', 'pubDate', 'updated', 'date']));
  const body = tagText(block, ['encoded', 'content', 'description', 'summary']) ?? title;
  if (!title || !link || !published || !body) return null;
  if (!inWindow(published, now)) return null;
  return { toolId, title, body, link, guid, publishedAt: published };
}

/**
 * RSS 2.0 and Atom items inside the lookback window. Undated items are dropped.
 * `inWindow` counts those items before the category filter.
 */
export function parseFeedPage(
  xml: string,
  toolId: ToolId,
  now: Date,
  category?: FeedCategory,
): FeedPage {
  const chunks = blocks(xml, 'item');
  const entries = chunks.length > 0 ? chunks : blocks(xml, 'entry');
  const items: FeedItem[] = [];
  let inWindow = 0;
  for (const block of entries) {
    const item = itemFromBlock(block, toolId, now);
    if (!item) continue;
    inWindow += 1;
    if (!selected(categories(block), category)) continue;
    items.push(item);
  }
  items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return { items, inWindow };
}

/** RSS 2.0 and Atom items inside the lookback window. Undated items are dropped. */
export function parseFeed(xml: string, toolId: ToolId, now: Date): FeedItem[] {
  return parseFeedPage(xml, toolId, now).items;
}
