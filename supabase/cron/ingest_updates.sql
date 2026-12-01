-- Schedule ingest-updates every 3 hours.
-- Run this once in the Caughtly SQL editor after the ingest migration is applied
-- and the Vault secret ingest_cron_secret holds the same value as the
-- INGEST_CRON_SECRET edge function secret. This file does not contain the secret.
-- Scheduling the same job name again replaces the previous command.

select cron.schedule(
  'ingest-updates-every-3h',
  '20 */3 * * *',
  $$
  select net.http_post(
    url := 'https://qrlteljsdtpsoppmyeqq.supabase.co/functions/v1/ingest-updates',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ingest-secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'ingest_cron_secret'
        limit 1
      )
    ),
    body := '{"trigger":"cron"}'::jsonb,
    timeout_milliseconds := 90000
  );
  $$
);

-- Daily retention. Plain SQL as postgres. No HTTP call and no secret.
-- Scheduling the same job name again replaces the previous command.
select cron.schedule(
  'ingest-cleanup-daily',
  '40 3 * * *',
  $$ select ingest.cleanup(); $$
);
