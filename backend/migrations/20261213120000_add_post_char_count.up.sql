-- Derived from content_md by Postgres, so it backfills existing rows and can never go stale.
-- Additive only: no existing column or row is modified.
alter table posts
  add column char_count integer
    generated always as (char_length(content_md)) stored;
