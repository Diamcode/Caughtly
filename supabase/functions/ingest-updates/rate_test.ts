import { assertEquals } from 'jsr:@std/assert@1.0.19';

import type { ChatRequest } from './prompt.ts';
import { rateItem, type ModelClient, type ModelResponse } from './rate.ts';

const ITEM = {
  title: 'Voice mode',
  sourceUrl: 'https://cursor.com/changelog/voice',
  body: 'Talk to agents.',
};

function client(response: ModelResponse): ModelClient & { requests: ChatRequest[] } {
  const requests: ChatRequest[] = [];
  return {
    requests,
    complete(request) {
      requests.push(request);
      return Promise.resolve(response);
    },
  };
}

const published = {
  title: 'Voice chat',
  summary: 'Talk to the agent.',
  body: 'A two-way voice conversation is available.',
  impact: 'Useful',
  for_you: {
    designer: null,
    engineer: 'Listen while it works.',
    product: null,
    founder: null,
    marketing: null,
    other: null,
  },
  relevance: {
    designer: null,
    engineer: 80,
    product: null,
    founder: null,
    marketing: null,
    other: null,
  },
  roles: ['engineer'],
  importance: 70,
  changes: ['Voice chat is in the agents window.', 'Dictation still types into the input.'],
  steps: null,
  prompt: null,
  tags: ['voice'],
  skip: false,
  skip_reason: null,
};

Deno.test('a mocked model publishes, skips, and stops on a spend limit', async () => {
  const signal = AbortSignal.timeout(1000);
  const ok = client({
    status: 200,
    body: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(published) } }], usage: { prompt_tokens: 100, completion_tokens: 40 } },
  });
  const publishedResult = await rateItem(ITEM, ok, signal);
  assertEquals(publishedResult.kind, 'publish');
  if (publishedResult.kind === 'publish') assertEquals(publishedResult.value.importance, 70);
  assertEquals(ok.requests[0].model, 'gpt-6-luna');
  assertEquals(ok.requests[0].reasoning_effort, 'none');

  const stopped = await rateItem(ITEM, client({
    status: 429,
    body: { error: { code: 'project_spend_limit_exceeded', message: 'limit' } },
  }), signal);
  assertEquals(stopped, { kind: 'http', status: 429, code: 'project_spend_limit_exceeded', stopRun: true });

  const failed = await rateItem(ITEM, client({ status: 500, body: { error: { code: 'server_error' } } }), signal);
  assertEquals(failed.kind, 'http');
  if (failed.kind === 'http') assertEquals(failed.stopRun, true);

  const quota = await rateItem(ITEM, client({
    status: 429,
    body: { error: { code: 'insufficient_quota' } },
  }), signal);
  assertEquals(quota, { kind: 'http', status: 429, code: 'insufficient_quota', stopRun: true });

  const retired = await rateItem(ITEM, client({ status: 404, body: { error: { code: 'model_not_found' } } }), signal);
  assertEquals(retired, { kind: 'http', status: 404, code: 'model_not_found', stopRun: true });

  const badRequest = await rateItem(ITEM, client({ status: 400, body: { error: { code: 'invalid_request' } } }), signal);
  assertEquals(badRequest.kind, 'http');
  if (badRequest.kind === 'http') assertEquals(badRequest.stopRun, false);

  const invalid = await rateItem(ITEM, client({
    status: 200,
    body: { choices: [{ finish_reason: 'stop', message: { content: 'nope' } }] },
  }), signal);
  assertEquals(invalid.kind, 'invalid');
});
