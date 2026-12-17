-- Step 3 of 3 (docs/private-lesson-pdfs.md). CUTOVER: run only after the new app
-- is live with SUPABASE_SECRET_KEY, because the old app needs the public bucket.
-- One statement: verification, policies and the bucket flag change together.
do $migration$
declare
  prefix constant text := 'https://spzefehvsmcwydmqofkc.supabase.co/storage/v1/object/public/lessons_materials/';
begin
  perform set_config('lock_timeout', '5s', true);
  lock table public.lessons in share row exclusive mode;

  -- Pick up PDFs saved by the old app after step 2. The new app clears pdf_url
  -- whenever it changes pdf_path, so a remaining pdf_url is the latest write.
  if exists (
    select 1 from public.lessons
    where pdf_url is not null and not starts_with(pdf_url, prefix)
  ) then
    raise exception 'Unexpected lessons.pdf_url format';
  end if;

  update public.lessons
  set pdf_path = substr(pdf_url, length(prefix) + 1)
  where pdf_url is not null
    and pdf_path is distinct from substr(pdf_url, length(prefix) + 1);

  if exists (
    select 1 from public.lessons
    where type = 'pdf'
      and not exists (
        select 1 from storage.objects
        where bucket_id = 'lessons_materials' and name = pdf_path
      )
  ) then
    raise exception 'A PDF lesson has no matching storage object';
  end if;

  -- An unknown policy could expose the bucket to direct reads or signing.
  if (
    select array_agg(format('%s/%s', policyname, cmd) order by policyname collate "C")
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
  ) is distinct from array[
    'lessons_materials_admin_delete/DELETE',
    'lessons_materials_admin_insert/INSERT',
    'lessons_materials_read/SELECT'
  ] then
    raise exception 'Unexpected policies on storage.objects';
  end if;

  drop policy lessons_materials_read on storage.objects;

  -- Storage deletes need SELECT on the row. Scoping it to delete operations means
  -- nobody with a user session, admins included, can read, list or sign objects:
  -- only the server (secret key) issues links, so only it chooses the lifetime.
  create policy lessons_materials_admin_delete_lookup on storage.objects
    for select to authenticated
    using (
      bucket_id = 'lessons_materials'
      and storage.allow_any_operation(array['object.delete', 'object.delete_many'])
      and public.is_admin()
    );

  update storage.buckets set public = false where id = 'lessons_materials';
  if not found then
    raise exception 'Bucket lessons_materials does not exist';
  end if;
end;
$migration$;
