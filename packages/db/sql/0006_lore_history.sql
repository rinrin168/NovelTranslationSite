-- When each wiki entry first appeared, and what its description said after each chapter,
-- so the reader's wiki can hide what a chapter not yet reached would give away.
alter table glossary_terms add column first_position numeric;

create table lore_history (
  term_id uuid not null references glossary_terms(id) on delete cascade,
  position numeric not null,
  notes text not null,
  primary key (term_id, position)
);

-- No policies on purpose: the browser key can read and write nothing.
alter table lore_history enable row level security;
