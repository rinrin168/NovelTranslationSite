-- Words the reader saved while reading, to study later.
create table vocab (
  id uuid primary key default gen_random_uuid(),
  word text not null unique,
  pinyin text not null default '',
  meaning text not null default '',
  example_zh text,
  example_en text,
  novel_id uuid references novels(id) on delete set null,
  chapter_id uuid references chapters(id) on delete set null,
  created_at timestamptz not null default now(),
  -- Spaced review: when it is next due and how well it is known.
  due_at timestamptz not null default now(),
  reps integer not null default 0,
  ease real not null default 2.5,
  interval_days real not null default 0
);

create index vocab_due on vocab (due_at);

-- No policies on purpose: the browser key can read and write nothing.
alter table vocab enable row level security;
