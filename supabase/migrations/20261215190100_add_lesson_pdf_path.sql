-- Step 2 of 3 (docs/private-lesson-pdfs.md). Additive: the old app keeps using
-- pdf_url, the new app uses pdf_path. Nothing is deleted.
do $migration$
declare
  -- The only legacy format in use; anything else needs a human decision.
  prefix constant text := 'https://spzefehvsmcwydmqofkc.supabase.co/storage/v1/object/public/lessons_materials/';
begin
  perform set_config('lock_timeout', '5s', true);

  alter table public.lessons add column pdf_path text;
  comment on column public.lessons.pdf_path is
    'Object name in the lessons_materials bucket. Never a URL or a signature.';

  if exists (
    select 1 from public.lessons
    where pdf_url is not null and not starts_with(pdf_url, prefix)
  ) then
    raise exception 'Unexpected lessons.pdf_url format';
  end if;

  update public.lessons
  set pdf_path = substr(pdf_url, length(prefix) + 1)
  where pdf_url is not null;

  if exists (
    select 1 from public.lessons
    where pdf_path is not null
      and not exists (
        select 1 from storage.objects
        where bucket_id = 'lessons_materials' and name = pdf_path
      )
  ) then
    raise exception 'lessons.pdf_url points to a missing storage object';
  end if;

  -- The allowed characters exclude URLs, query strings and percent-encoding.
  -- type = 'pdf' must not require a path here: reordering lessons upserts rows
  -- without it, and CHECK runs on the proposed row before ON CONFLICT.
  alter table public.lessons add constraint lessons_pdf_path_format
    check (pdf_path ~ '^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$');
end;
$migration$;
