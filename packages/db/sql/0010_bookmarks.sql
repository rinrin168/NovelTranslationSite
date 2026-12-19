-- Passages the reader marked while reading, with an optional note.
create table bookmarks (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters(id) on delete cascade,
  paragraph_id integer not null,
  excerpt text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (chapter_id, paragraph_id)
);

create index bookmarks_chapter on bookmarks (chapter_id);

-- No policies on purpose: the browser key can read and write nothing.
alter table bookmarks enable row level security;
