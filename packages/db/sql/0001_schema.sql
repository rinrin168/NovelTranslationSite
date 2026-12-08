-- Version 1 schema, copied from docs/TECHNICAL-DESIGN.md (Build reference > Database schema).
create table settings (
  id int primary key default 1 check (id = 1),  -- only ever one row
  reader jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table novels (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  original_title text,
  source_lang text not null check (source_lang in ('zh','ja','ko')),
  source_host text,
  style_notes text,
  last_read_chapter_id uuid,
  created_at timestamptz not null default now()
);

create table chapters (
  id uuid primary key default gen_random_uuid(),
  novel_id uuid not null references novels(id) on delete cascade,
  position numeric not null,
  source_url text,
  next_url text,
  raw_title text,
  raw_paragraphs jsonb not null default '[]',  -- [{"id":1,"text":"..."}]
  raw_hash text,
  scroll_percent real not null default 0,
  created_at timestamptz not null default now(),
  unique (novel_id, position),
  unique (novel_id, source_url)
);

alter table novels add foreign key (last_read_chapter_id)
  references chapters(id) on delete set null;

create table translations (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters(id) on delete cascade,
  version int not null default 1,
  status text not null default 'queued' check (status in
    ('queued','fetching','translating','checking','done','needs_text','failed')),
  quality text not null default 'standard' check (quality in ('standard','high')),
  model text,
  title text,
  paragraphs jsonb not null default '[]',      -- [{"id":1,"text":"...","edited":false}]
  warnings jsonb not null default '[]',
  error_code text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (chapter_id, version)
);

create table glossary_terms (
  id uuid primary key default gen_random_uuid(),
  novel_id uuid not null references novels(id) on delete cascade,
  source_term text not null,
  english_term text not null,
  kind text not null check (kind in ('character','title','term')),
  gender text check (gender in ('male','female','other','unknown')),
  notes text,
  confirmed boolean not null default false,
  unique (novel_id, source_term)
);

create table usage_events (
  id bigint generated always as identity primary key,
  translation_id uuid references translations(id) on delete set null,
  model text not null,
  input_tokens int not null,
  cached_tokens int not null default 0,
  output_tokens int not null,
  cost_usd numeric(10,6) not null,
  created_at timestamptz not null default now()
);

create index on usage_events (created_at);

-- No policies on purpose: the browser key can read and write nothing.
alter table settings enable row level security;
alter table novels enable row level security;
alter table chapters enable row level security;
alter table translations enable row level security;
alter table glossary_terms enable row level security;
alter table usage_events enable row level security;
