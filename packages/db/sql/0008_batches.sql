-- Adding many chapters from links in one go. The worker fetches them one by one.
create table batches (
  id uuid primary key default gen_random_uuid(),
  novel_id uuid not null references novels(id) on delete cascade,
  quality text not null default 'standard',
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  -- Either a list of links, or one link to start from and how many chapters to follow.
  urls jsonb not null default '[]',
  start_url text,
  total integer not null,
  added integer not null default 0,
  message text,
  created_at timestamptz not null default now()
);

create index batches_novel on batches (novel_id, created_at desc);

-- No policies on purpose: the browser key can read and write nothing.
alter table batches enable row level security;
