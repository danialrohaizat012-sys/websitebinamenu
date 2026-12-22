create schema bm_sandbox;
revoke all on schema bm_sandbox from public, anon, authenticated;
create table bm_sandbox.payments (
 ref text primary key check(ref ~ '^BM[A-F0-9]{16}$'),
 sen integer not null check(sen>0), intent_id text unique, txn text unique,
 created_at timestamptz default now() not null
);
create table bm_sandbox.events (
 ref text references bm_sandbox.payments, txn text not null, status text not null,
 source text check(source in ('callback','lookup')), received_at timestamptz default now(),
 primary key(ref,txn,status,source)
);
alter table bm_sandbox.payments enable row level security;
alter table bm_sandbox.events enable row level security;
revoke all on all tables in schema bm_sandbox from public,anon,authenticated;
