import { secretOk } from './auth.ts';
import type { Deps } from './run.ts';
import { runIngest } from './run.ts';

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export async function handleRequest(req: Request, deps: Deps & { cronSecret: string | undefined }): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!secretOk(req.headers.get('x-ingest-secret'), deps.cronSecret)) {
    return json({ error: 'unauthorized' }, 401);
  }
  try {
    const result = await runIngest(deps);
    return json(result, result.ok ? 200 : 500);
  } catch {
    console.error('ingest run failed');
    return json({ ok: false, error: 'run_failed' }, 500);
  }
}
