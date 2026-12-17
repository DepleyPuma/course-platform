-- Step 1 of 3 (docs/private-lesson-pdfs.md). Safe with the old and new app.
-- Course content: signed-in users only, published lesson in a published module.
-- "Admins can manage ..." (ALL) stays untouched and keeps admin CRUD on drafts.
-- One statement so an unexpected policy rolls back all changes.
do $migration$
begin
  perform set_config('lock_timeout', '5s', true);
  lock table public.modules, public.lessons in access exclusive mode;

  if exists (
    select 1
    from pg_class
    where oid in ('public.modules'::regclass, 'public.lessons'::regclass)
      and not relrowsecurity
  ) then
    raise exception 'RLS is disabled on public.modules or public.lessons';
  end if;

  -- Permissive policies are OR-ed: an unknown one could keep content open.
  if (
    select array_agg(format('%s/%s/%s', tablename, policyname, cmd)
                     order by tablename collate "C", policyname collate "C")
    from pg_policies
    where schemaname = 'public' and tablename in ('modules', 'lessons')
  ) is distinct from array[
    'lessons/Admins can manage lessons/ALL',
    'lessons/Anyone can view published lessons/SELECT',
    'modules/Admins can manage modules/ALL',
    'modules/Anyone can view published modules/SELECT'
  ] then
    raise exception 'Unexpected policies on public.modules or public.lessons';
  end if;

  alter policy "Anyone can view published modules" on public.modules
    to authenticated
    using (status = 'published');
  alter policy "Anyone can view published modules" on public.modules
    rename to "Authenticated can view published modules";

  alter policy "Anyone can view published lessons" on public.lessons
    to authenticated
    using (
      status = 'published'
      and exists (
        select 1
        from public.modules
        where modules.id = lessons.module_id
          and modules.status = 'published'
      )
    );
  alter policy "Anyone can view published lessons" on public.lessons
    rename to "Authenticated can view published lessons";
end;
$migration$;
