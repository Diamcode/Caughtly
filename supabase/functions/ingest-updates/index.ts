// verify_jwt is off for this function. The x-ingest-secret header is the gate.
import { createDb, createServiceClient } from './db.ts';
import { handleRequest } from './http.ts';
import { openAiClient } from './openai.ts';

Deno.serve((req) => {
  const cronSecret = Deno.env.get('INGEST_CRON_SECRET');
  const openAiKey = Deno.env.get('OPENAI_API_KEY') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('ingest is missing the injected Supabase service env');
    return Promise.resolve(
      new Response(JSON.stringify({ ok: false, error: 'not_configured' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      }),
    );
  }
  return handleRequest(req, {
    cronSecret,
    openAiKey,
    db: createDb(createServiceClient(supabaseUrl, serviceRoleKey)),
    model: openAiClient(openAiKey, fetch),
    fetch,
    now: () => Date.now(),
  });
});
