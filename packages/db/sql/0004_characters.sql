-- Characters the reader writes up for a novel: name, background and a picture.
create table characters (
  id uuid primary key default gen_random_uuid(),
  novel_id uuid not null references novels(id) on delete cascade,
  name text not null,
  background text,
  image_base64 text,  -- always a JPEG, shrunk in the browser before upload
  image_updated_at timestamptz,
  created_at timestamptz not null default now()
);

create index characters_novel on characters (novel_id, created_at);

-- No policies on purpose: the browser key can read and write nothing.
alter table characters enable row level security;
