-- Family accounts. Only the server function in functions/family touches these tables.
-- They sit in their own schema, which Supabase's public API doesn't serve, and row level security
-- with no policies turns away everyone else even if that ever changes.
create schema family_app;

create table family_app.families (
  id uuid primary key default gen_random_uuid(),
  -- The grown-up whose email and password open this family. Deleting their account deletes everything below.
  owner uuid not null unique references auth.users (id) on delete cascade,
  -- The whole family as the app knows it (src/domain/types.ts), checked by checkFamily before every write.
  data jsonb not null,
  version bigint not null default 1,
  zone text not null,
  -- The latest action ids, so one that's sent twice only counts once.
  applied jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table family_app.devices (
  id uuid primary key default gen_random_uuid(),
  family uuid not null references family_app.families (id) on delete cascade,
  -- SHA-256 of the key the device holds. The key itself is never stored.
  key_hash text not null unique,
  role text not null check (role in ('grownup', 'kid')),
  -- Null on a kids' device means it's shared by all of them.
  kid_id text,
  name text not null,
  -- "iPhone", "iPad", "Computer": helps tell a lost one from the rest.
  kind text not null default '',
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index on family_app.devices (family);

create table family_app.invites (
  code_hash text primary key,
  family uuid not null references family_app.families (id) on delete cascade,
  role text not null check (role in ('grownup', 'kid')),
  kid_id text,
  name text not null,
  expires_at timestamptz not null
);
create index on family_app.invites (family);

-- Photos of finished chores. Each is deleted as soon as a grown-up has answered.
create table family_app.photos (
  family uuid not null references family_app.families (id) on delete cascade,
  id text not null,
  picture text not null,
  created_at timestamptz not null default now(),
  primary key (family, id)
);

-- Wrong passwords, so nobody can sit and guess.
create table family_app.tries (
  who text not null,
  at timestamptz not null default now()
);
create index on family_app.tries (who, at);

alter table family_app.families enable row level security;
alter table family_app.devices enable row level security;
alter table family_app.invites enable row level security;
alter table family_app.photos enable row level security;
alter table family_app.tries enable row level security;
