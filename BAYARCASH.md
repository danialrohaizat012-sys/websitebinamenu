# BinaMenu · FPX sandbox

This branch is for a one-off first-month estimate on the sales site. It cannot activate subscriptions, issue orders or take live payments. Use synthetic data. Production is disabled even if BC_MODE is set. Restaurant orders and renewals are separate.

## Setup

Use an isolated Supabase test project. Run this once in its SQL editor.

```sql
create table public.bm_fpx_test (
  ref text primary key check (ref ~ '^BM[A-F0-9]{16}$'),
  sen integer not null check (sen > 0),
  intent_id text unique,
  txn text unique,
  created_at timestamptz not null default now()
);
alter table public.bm_fpx_test enable row level security;
revoke all on public.bm_fpx_test from public, anon, authenticated;
grant select,insert,update on public.bm_fpx_test to service_role;
```

Set Vercel variables only on the dedicated sandbox branch. BC_MODE=sandbox, BC_ORIGIN is the HTTPS origin without a trailing slash. BC_TOKEN, BC_PORTAL and BC_SECRET come from the BayarCash sandbox. BC_TEST_DB_URL and BC_TEST_DB_KEY are the isolated project URL and its server secret. Never use the shared BinaLab production key. Restrict access to testers, rate-limit start and permit BayarCash to reach the callback. Do not remove deployment protection globally.

Run `node --test test/bayarcash.test.mjs`. Verify the sandbox payment, failure and cancellation, retry, signed callback, return page and transaction lookup against https://api-reference.bayarcash.com/. When callbacks cannot reach a protected preview, the return page checks the stored payment intent and verifies a successful attempt against the transaction endpoint. This does not validate webhook delivery. The ledger records successful transactions only. Unconfirmed states remain pending. Verify the sandbox redirect host, signed amount formatting and return query handling before live work.

Live release requires merchant approval, confirmed prices and channels, a durable order with fulfilment details, reconciliation for unsuccessful and refunded payments and explicit production configuration. No customer details are forwarded in this test.

## Sandbox test results

The BinaMenu checkout and shared gateway library were exercised on loopback with in-memory rows and synthetic details. A 34-character order number returned 422. The shorter reference was accepted. The provider appends its own query string, so both gateway URLs must be free of query parameters. The handler identifies browser returns by GET and notifications by POST. A redirect never authorizes fulfilment.

Pro + 25 cards + peninsula shipping (MYR 607) returned successfully for both the mock approval and decline paths. Approved payments also matched the separate transaction lookup. No live charge, customer order, subscription or real callback was submitted. The Vercel deployment, persistent database and webhook delivery still require end-to-end tests.
