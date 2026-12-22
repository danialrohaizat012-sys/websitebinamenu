# BinaMenu FPX sandbox

Website checkout for a simulated first month. Production is disabled. Use synthetic data only.

## Deployment

The BinaLab project has a private bm_sandbox schema created by sandbox.sql. Do not reapply. No grants to client roles. The bm-fpx-sandbox Edge Function runs supabase/index.ts with lib/bayarcash.mjs bundled beside it. JWT checking is off for the gateway. Callbacks require the BayarCash signature and independent intent and transaction lookups. Only signed confirmations matching the order, amount and currency can record a callback. Each transaction status has one event per source. Never use redirect parameters as proof of payment.

Sandbox credentials are provisioned in Vault under bm_sandbox_v1 (JSON fields token, portal, secret). No setup route remains. For another QA session generate a fresh random 32-byte key encoded as hex. Replace REPLACE_HASH at deploy time with the SHA-256 hex digest of the encoded string. Keep the actual key server-side as BC_QA_KEY with BC_MODE=sandbox and BC_ORIGIN set to the protected preview origin without trailing slash. Only enable on a restricted test server. Never commit keys. The previous local QA key was discarded.

## Evidence

Local BinaMenu checkout → Supabase Edge → BayarCash sandbox → simulated bank → signed webhook and browser return. Pro, 25 cards, peninsula shipping. MYR 607 per attempt. Initial runtime Buffer error caused two HTTP 502 responses, then callback retries reconciled both. Fresh approval BME2E915F20DE99074 and decline BM398EADBC8AA259A0 matched both sources. Four payment rows, eight events. No live charge, order, renewal or subscription. Hosted preview payment remains disabled. Run node --test test/*.mjs for local regression tests.
