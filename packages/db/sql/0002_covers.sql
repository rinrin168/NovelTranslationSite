-- Cover pictures. Kept apart from novels so lists don't load the images.
alter table novels add column cover_updated_at timestamptz;

create table novel_covers (
  novel_id uuid primary key references novels(id) on delete cascade,
  image_base64 text not null  -- always a JPEG, shrunk in the browser before upload
);

-- No policies on purpose: the browser key can read and write nothing.
alter table novel_covers enable row level security;
