import type { ToolId } from './sources.ts';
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

/** RSS 2.0 and Atom items inside the lookback window. Undated items are dropped. */
export function parseFeed(xml: string, toolId: ToolId, now: Date): FeedItem[] {
  const chunks = blocks(xml, 'item');
  const entries = chunks.length > 0 ? chunks : blocks(xml, 'entry');
  const items: FeedItem[] = [];
  for (const block of entries) {
    const item = itemFromBlock(block, toolId, now);
    if (item) items.push(item);
  }
  items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return items;
}
