-- A book imported from a file that is already in English is read as it is, with nothing to translate.
alter table novels add column as_is boolean not null default false;
