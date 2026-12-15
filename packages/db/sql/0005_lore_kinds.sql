-- The lore wiki now holds places, groups, items and power-system entries as well.
alter table glossary_terms drop constraint if exists glossary_terms_kind_check;
alter table glossary_terms add constraint glossary_terms_kind_check
  check (kind in ('character','title','place','group','item','power','term'));
