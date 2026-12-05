import {
  FETCH_TIMEOUT_MS,
  MAX_FEED_PAGES,
  MAX_PER_RUN,
  MAX_PER_SOURCE,
  MAX_STORED_BODY,
  RUN_DEADLINE_MS,
  USER_AGENT,
} from './constants.ts';
import type { IngestDb, RunPatch, UpdateRow } from './db.ts';
import { readLimitedBody } from './fetch_body.ts';
import { parseFeedPage } from './parse_feed.ts';
import { parseChangelog, parseDatedNotes } from './parse_changelog.ts';
import { rateItem, type ModelClient } from './rate.ts';
import { cronSlot, rotate, roundRobin } from './select.ts';
import { canonicalIdentity, noteCanonical, officialHttpsUrl, sourceKey, sourceUrlFor } from './source_key.ts';
import { SOURCES, type Source } from './sources.ts';
import { utcDate, utcHour } from './window.ts';

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type Deps = {
  db: IngestDb;
  model: ModelClient;
  fetch: FetchLike;
  now: () => number;
  openAiKey: string;
};

type Candidate = {
  source: Source;
  title: string;
  body: string;
  sourceUrl: string;
  canonical: string;
  sourceKey: string;
  guid: string | null;
  publishedAt: Date;
};

type SourceState = {
  source: Source;
  runId: string;
  httpStatus: number | null;
  error: string | null;
  seen: number;
  newCount: number;
  fresh: Candidate[];
  rated: number;
  published: number;
  skipped: number;
  capped: boolean;
};

export type RunReport = {
  ok: boolean;
  skipped?: 'already_running';
  error?: string;
  stopped?: string | null;
  ai_calls?: number;
  sources?: Array<{
    source: string;
    status: RunPatch['status'];
    seen: number;
    published: number;
    skipped: number;
    error: string | null;
  }>;
};

function clip(value: string, max: number): string {
  return value.length <= max ? value : value.slice(0, max);
}

async function toCandidate(
  source: Source,
  title: string,
  body: string,
  link: string,
  guid: string | null,
  publishedAt: Date,
): Promise<Candidate | null> {
  const keep = source.keepFragment === true;
  const sourceUrl = source.kind === 'markdown'
    ? officialHttpsUrl(link, source.allowedHosts)
    : sourceUrlFor(link, guid, source.allowedHosts, keep);
  if (!sourceUrl) return null;

  let canonical: string;
  try {
    canonical = source.kind === 'markdown'
      ? noteCanonical(source.toolId, utcDate(publishedAt), title)
      : canonicalIdentity(guid, sourceUrl, source.allowedHosts, keep);
  } catch {
    return null;
  }
  return {
    source,
    title: clip(title, 500),
    body: clip(body, MAX_STORED_BODY),
    sourceUrl,
    canonical: clip(canonical, 2000),
    sourceKey: await sourceKey(source.toolId, canonical),
    guid: guid ? clip(guid, 500) : null,
    publishedAt,
  };
}

type Read = { items: Candidate[]; inWindow: number };

function pageCount(source: Source): number {
  if (source.kind !== 'feed') return 1;
  const asked = source.maxPages ?? 1;
  if (!Number.isFinite(asked) || asked < 1) return 1;
  return Math.min(Math.floor(asked), MAX_FEED_PAGES);
}

function feedPageUrl(base: string, page: number): string {
  if (page <= 1) return base;
  const url = new URL(base);
  url.searchParams.set('paged', String(page));
  return url.toString();
}

async function readSource(source: Source, text: string, now: Date): Promise<Read> {
  if (source.kind === 'markdown') {
    const parsed = source.datedNotes
      ? parseDatedNotes(text, now, source.pageUrl ?? source.url)
      : parseChangelog(text, now, source.pageUrl ?? source.url);
    if (parsed.posts === 0) throw new Error('parse_empty');
    const items: Candidate[] = [];
    for (const note of parsed.items) {
      const item = await toCandidate(source, note.title, note.body, note.link, null, note.publishedAt);
      if (item) items.push(item);
    }
    return { items, inWindow: parsed.posts };
  }
  const page = parseFeedPage(text, source.toolId, now, source.category);
  const items: Candidate[] = [];
  for (const note of page.items) {
    const item = await toCandidate(source, note.title, note.body, note.link, note.guid, note.publishedAt);
    if (item) items.push(item);
  }
  return { items, inWindow: page.inWindow };
}

async function fetchSource(source: Source, deps: Deps, deadline: number, runId: string): Promise<SourceState> {
  const state: SourceState = {
    source,
    runId,
    httpStatus: null,
    error: null,
    seen: 0,
    newCount: 0,
    fresh: [],
    rated: 0,
    published: 0,
    skipped: 0,
    capped: false,
  };
  if (deps.now() >= deadline) {
    state.error = 'deadline';
    return state;
  }
  try {
    const collected: Candidate[] = [];
    const seenKey = new Set<string>();
    const pages = pageCount(source);
    for (let page = 1; page <= pages; page++) {
      if (deps.now() >= deadline) {
        state.error = 'deadline';
        return state;
      }
      const url = source.kind === 'feed' ? feedPageUrl(source.url, page) : source.url;
      const remain = Math.max(1, deadline - deps.now());
      const response = await deps.fetch(url, {
        redirect: 'manual',
        headers: {
          accept: 'application/xml, application/rss+xml, application/atom+xml, text/markdown, text/plain',
          'user-agent': USER_AGENT,
        },
        signal: AbortSignal.timeout(Math.min(FETCH_TIMEOUT_MS, remain)),
      });
      state.httpStatus = response.status;
      if ((response.status >= 300 && response.status < 400) || response.type === 'opaqueredirect') {
        state.error = 'redirect';
        return state;
      }
      const finalHost = responseHost(response.url);
      const requestedHost = new URL(url).hostname.toLowerCase();
      if (finalHost && finalHost !== requestedHost) {
        state.error = 'redirect';
        return state;
      }
      if (!response.ok) {
        state.error = `http ${response.status}`;
        return state;
      }
      const text = await readLimitedBody(response);
      const parsed = await readSource(source, text, new Date(deps.now()));
      for (const item of parsed.items) {
        if (seenKey.has(item.sourceKey)) continue;
        seenKey.add(item.sourceKey);
        collected.push(item);
      }
      if (source.kind !== 'feed' || parsed.inWindow === 0) break;
    }
    collected.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
    state.seen = collected.length;
    if (collected.length === 0) return state;
    const terminal = await deps.db.terminalKeys(collected.map((item) => item.sourceKey));
    const unseen = collected.filter((item) => !terminal.has(item.sourceKey));
    state.newCount = unseen.length;
    state.fresh = unseen.slice(0, MAX_PER_SOURCE);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    state.error = message === 'too_large' || message === 'redirect' || message === 'parse_empty'
      ? message
      : (state.error ?? 'fetch_failed');
  }
  return state;
}

function responseHost(url: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function statusFor(state: SourceState): RunPatch['status'] {
  if (state.error) return 'error';
  if (state.capped) return 'capped';
  if (state.seen === 0) return 'empty';
  return 'ok';
}

export async function runIngest(deps: Deps): Promise<RunReport> {
  if (!deps.openAiKey) return { ok: false, error: 'missing_openai_key' };

  const owner = crypto.randomUUID();
  const locked = await deps.db.tryLock(owner);
  if (!locked) return { ok: true, skipped: 'already_running' };

  const deadline = deps.now() + RUN_DEADLINE_MS;
  try {
    const runIds = await Promise.all(SOURCES.map((source) => deps.db.startRun(source.toolId)));
    const states = await Promise.all(
      SOURCES.map((source, index) => fetchSource(source, deps, deadline, runIds[index])),
    );

    const slot = cronSlot(utcHour(new Date(deps.now())), states.length);
    const picked = roundRobin(
      rotate(states.map((state) => state.fresh), slot),
      MAX_PER_RUN,
    );
    const ratedKeys = new Set<string>();

    let aiCalls = 0;
    let stopped: string | null = null;

    for (const item of picked) {
      const state = states.find((entry) => entry.source.toolId === item.source.toolId);
      if (!state) continue;
      if (deps.now() >= deadline) {
        state.capped = true;
        stopped = 'deadline';
        break;
      }

      const stillOwner = await deps.db.tryLock(owner);
      if (!stillOwner) {
        stopped = 'lease_lost';
        break;
      }

      const reserved = await deps.db.reserveCall();
      if (reserved == null) {
        state.capped = true;
        stopped = 'daily_cap';
        break;
      }

      await deps.db.saveItem({
        sourceKey: item.sourceKey,
        toolId: item.source.toolId,
        canonical: item.canonical,
        guid: item.guid,
        title: item.title,
        body: item.body,
        publishedAt: item.publishedAt.toISOString(),
      });

      let result;
      try {
        const remain = Math.max(1, deadline - deps.now());
        result = await rateItem(item, deps.model, AbortSignal.timeout(remain));
      } catch {
        aiCalls += 1;
        state.rated += 1;
        ratedKeys.add(item.sourceKey);
        await deps.db.setItem({
          sourceKey: item.sourceKey,
          status: 'error',
          skipReason: null,
          error: 'timeout',
          ai: null,
          incrementAttempt: true,
        });
        stopped = 'timeout';
        break;
      }

      aiCalls += 1;
      if (result.kind !== 'http' && result.tokens) {
        await deps.db.addTokens(result.tokens.input, result.tokens.output);
      }
      state.rated += 1;
      ratedKeys.add(item.sourceKey);

      if (result.kind === 'http') {
        if (result.stopRun) {
          stopped = result.code ?? `http ${result.status}`;
          await deps.db.setItem({
            sourceKey: item.sourceKey,
            status: 'error',
            skipReason: null,
            error: result.code ?? `http ${result.status}`,
            ai: null,
            incrementAttempt: false,
          });
          break;
        }
        await deps.db.setItem({
          sourceKey: item.sourceKey,
          status: 'error',
          skipReason: null,
          error: result.code ?? `http ${result.status}`,
          ai: null,
          incrementAttempt: result.status === 400,
        });
        continue;
      }

      if (result.kind === 'invalid') {
        await deps.db.setItem({
          sourceKey: item.sourceKey,
          status: 'error',
          skipReason: null,
          error: result.reason,
          ai: null,
          incrementAttempt: true,
        });
        continue;
      }

      if (result.kind === 'skip') {
        state.skipped += 1;
        await deps.db.setItem({
          sourceKey: item.sourceKey,
          status: 'skipped',
          skipReason: result.reason,
          error: null,
          ai: { skip: true, reason: result.reason },
          incrementAttempt: false,
        });
        continue;
      }

      const row: UpdateRow = {
        source_key: item.sourceKey,
        tool_id: item.source.toolId,
        tool_name: item.source.toolName,
        title: result.value.title,
        summary: result.value.summary,
        body: result.value.body,
        published_at: utcDate(item.publishedAt),
        published_hour: utcHour(item.publishedAt),
        impact: result.value.impact,
        for_you: result.value.forYou,
        changes: result.value.changes,
        steps: result.value.steps,
        prompt: result.value.prompt,
        source_url: item.sourceUrl,
        relevance: result.value.relevance,
        roles: result.value.roles,
        tags: result.value.tags,
        importance: result.value.importance,
      };
      const inserted = await deps.db.publish(row);
      if (inserted) state.published += 1;
      await deps.db.setItem({
        sourceKey: item.sourceKey,
        status: 'published',
        skipReason: null,
        error: null,
        ai: result.value,
        incrementAttempt: false,
      });
    }

    if (stopped) {
      for (const state of states) {
        if (state.fresh.some((item) => !ratedKeys.has(item.sourceKey))) state.capped = true;
      }
    }

    const sources = [];
    for (const state of states) {
      const status = statusFor(state);
      await deps.db.finishRun(state.runId, {
        status,
        httpStatus: state.httpStatus,
        itemsSeen: state.seen,
        itemsNew: state.newCount,
        itemsRated: state.rated,
        itemsPublished: state.published,
        itemsSkipped: state.skipped,
        error: state.error,
      });
      sources.push({
        source: state.source.toolId,
        status,
        seen: state.seen,
        published: state.published,
        skipped: state.skipped,
        error: state.error,
      });
    }

    return { ok: true, stopped, ai_calls: aiCalls, sources };
  } finally {
    try {
      await deps.db.unlock(owner);
    } catch {
      console.error('ingest unlock failed');
    }
  }
}
