-- Paragraphs a reader marked as translated badly, and a log of what was read each day.
alter table translations add column flagged jsonb not null default '[]';
-- What the flagged paragraphs said, kept while they are translated again so the AI can do better.
alter table translations add column retry jsonb not null default '[]';

create table reading_log (
  chapter_id uuid not null references chapters(id) on delete cascade,
  day date not null,
  words integer not null,
  primary key (chapter_id, day)
);

-- No policies on purpose: the browser key can read and write nothing.
alter table reading_log enable row level security;
