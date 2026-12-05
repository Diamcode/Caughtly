import { decodeEntities, stripHtml } from './text.ts';
import { inWindow, utcDate } from './window.ts';

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/** One path segment, the shape of https://claude.com/changelog/<slug>. */
const ENTRY_PATH = /^\/changelog\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type NoteItem = {
  title: string;
  body: string;
  link: string;
  publishedAt: Date;
  dateIso: string;
};

export type ChangelogParse = {
  /** `<article data-post>` elements in the document, before the date window. */
  posts: number;
  items: NoteItem[];
};

function attr(attrs: string, name: string): string | null {
  const re = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = attrs.match(re);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function parseAbbrevDate(text: string): Date | null {
  const match = text.match(/^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})$/);
  if (!match) return null;
  const month = MONTHS[match[1].toLowerCase()];
  if (month == null) return null;
  const day = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day, 12, 0, 0));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

function findDate(block: string): Date | null {
  for (const match of block.matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)) {
    const date = parseAbbrevDate(stripHtml(match[1]));
    if (date) return date;
  }
  return null;
}

/**
 * Entry links are a single /changelog/<slug> path on the changelog host.
 * Filter links (/changelog?product=claude) and any other host are dropped.
 */
function entryLink(href: string, page: URL): string | null {
  const raw = decodeEntities(href).trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw, page);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return null;
  if (url.hostname.toLowerCase() !== page.hostname.toLowerCase()) return null;
  if (url.search !== '' || url.hash !== '') return null;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  if (!ENTRY_PATH.test(path)) return null;
  return `https://${url.hostname.toLowerCase()}${path}`;
}

/**
 * Claude's product changelog is server-rendered HTML: each note is an
 * `<article data-post>` with an abbreviated date, an h2 entry link, and a
 * summary paragraph. Date-only notes are stored at 12:00 UTC.
 * `posts` counts those articles even when the date window drops them.
 */
export function parseChangelog(html: string, now: Date, pageUrl: string): ChangelogParse {
  let page: URL | null = null;
  try {
    const parsed = new URL(pageUrl);
    if (parsed.protocol === 'https:') page = parsed;
  } catch {
    page = null;
  }

  const items: NoteItem[] = [];
  let posts = 0;
  for (const match of html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)) {
    if (!/\bdata-post\b/.test(match[1])) continue;
    posts += 1;
    const block = match[2];
    const heading = block.match(/<h2\b[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!heading) continue;
    const href = attr(heading[1], 'href');
    const title = stripHtml(heading[2]);
    const published = findDate(block);
    const paragraph = heading.index == null
      ? null
      : block.slice(heading.index + heading[0].length).match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    const body = paragraph ? stripHtml(paragraph[1]) : '';
    const link = href && page ? entryLink(href, page) : null;
    if (!published || !title || !body || !link || !inWindow(published, now)) continue;
    items.push({
      title,
      body,
      link,
      publishedAt: published,
      dateIso: utcDate(published),
    });
  }
  items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return { posts, items };
}

const FULL_MONTHS: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

function parseFullDate(text: string): Date | null {
  const match = text.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  if (!match) return null;
  const month = FULL_MONTHS[match[1].toLowerCase()];
  if (month == null) return null;
  const day = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day, 12, 0, 0));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

/**
 * ChatGPT's help-center notes: a long-month h1 (`December 4, 2026`), then h2
 * titles and paragraphs. Abbreviated history (`Dec 12, 2024`) is not a date,
 * so it closes the open day. Notes share the article URL. `posts` counts h2
 * notes under a real date even when the window drops them.
 */
export function parseDatedNotes(html: string, now: Date, pageUrl: string): ChangelogParse {
  const cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const headings = [...cleaned.matchAll(/<h([12])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((match) => ({
    level: Number(match[1]),
    text: stripHtml(match[2]),
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));

  const items: NoteItem[] = [];
  let posts = 0;
  let published: Date | null = null;
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i];
    if (!heading) continue;
    if (heading.level === 1) {
      published = parseFullDate(heading.text);
      continue;
    }
    if (!published || !heading.text || heading.text === 'Was this article helpful?') continue;
    posts += 1;
    const next = headings[i + 1];
    const slice = cleaned.slice(heading.end, next ? next.start : cleaned.length);
    const body = [...slice.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((paragraph) => stripHtml(paragraph[1]))
      .filter(Boolean)
      .join(' ');
    if (!body || !inWindow(published, now)) continue;
    items.push({
      title: heading.text,
      body,
      link: pageUrl,
      publishedAt: published,
      dateIso: utcDate(published),
    });
  }
  items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return { posts, items };
}
