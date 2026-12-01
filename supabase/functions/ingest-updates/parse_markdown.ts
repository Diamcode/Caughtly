import { inWindow, utcDate } from './window.ts';

const MONTHS: Record<string, number> = {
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

export type NoteItem = {
  title: string;
  body: string;
  publishedAt: Date;
  dateIso: string;
};

function parseHeadingDate(line: string): Date | null {
  const match = line.match(/^###\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})\s*$/);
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

function cleanTitle(raw: string): string {
  const linked = raw.match(/^\[(.+)\]\([^)]+\)$/);
  return (linked?.[1] ?? raw).trim();
}

/**
 * Claude's help-center markdown: a date heading, then bold titles.
 * Date-only notes are stored at 12:00 UTC.
 */
export function parseReleaseNotes(markdown: string, now: Date): NoteItem[] {
  const items: NoteItem[] = [];
  let published: Date | null = null;
  let title: string | null = null;
  let body: string[] = [];

  const flush = () => {
    if (!published || !title) return;
    const text = body.join('\n').trim();
    if (!text || !inWindow(published, now)) return;
    items.push({
      title,
      body: text,
      publishedAt: published,
      dateIso: utcDate(published),
    });
  };

  for (const line of markdown.split(/\r?\n/)) {
    const date = parseHeadingDate(line.trim());
    if (date) {
      flush();
      published = date;
      title = null;
      body = [];
      continue;
    }
    const heading = line.trim().match(/^\*\*(.+)\*\*$/);
    if (heading && published) {
      flush();
      title = cleanTitle(heading[1]);
      body = [];
      continue;
    }
    if (title) body.push(line);
  }
  flush();
  items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return items;
}
