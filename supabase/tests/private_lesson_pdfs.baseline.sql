-- Synthetic copy of the production schema from before the private PDF
-- migrations. For a fresh, throwaway local Supabase stack only.
do $$
begin
  if to_regclass('public.users') is not null
    or to_regclass('public.modules') is not null
    or to_regclass('public.lessons') is not null
    or to_regclass('public.user_progress') is not null
    or to_regprocedure('public.is_admin()') is not null
    or exists (select 1 from auth.users)
    or exists (select 1 from storage.buckets where id = 'lessons_materials')
  then
    raise exception 'Integration tests require a fresh, disposable Supabase stack';
  end if;
end;
$$;

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  firstname text,
  lastname text,
  role text default 'user' check (role in ('user', 'admin')),
  additional_roles text[] default '{}',
  created_at timestamptz default now()
);
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  order_index integer not null,
  status text default 'published' check (status in ('published', 'draft')),
  created_at timestamptz default now()
);
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  type text not null check (type in ('video', 'pdf', 'text')),
  status text default 'published' check (status in ('published', 'draft')),
  order_index integer not null,
  description text,
  video_url text,
  video_duration text,
  pdf_url text,
  text_content text,
  created_at timestamptz default now()
);
create table public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed boolean default false,
  unique (user_id, lesson_id)
);
grant all on public.users, public.modules, public.lessons, public.user_progress
  to anon, authenticated, service_role;

create function public.is_admin() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.users enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.user_progress enable row level security;

create policy "Admins can view all profiles" on public.users
  for select to authenticated using (is_admin());
create policy "Users can see their own profile" on public.users
  for select to authenticated using (auth.uid() = id);
create policy "Admins can manage modules" on public.modules for all
  using (exists (select 1 from users where users.id = auth.uid() and users.role = 'admin'));
create policy "Anyone can view published modules" on public.modules for select
  using (status = 'published' or exists (select 1 from users where users.id = auth.uid() and users.role = 'admin'));
create policy "Admins can manage lessons" on public.lessons for all
  using (exists (select 1 from users where users.id = auth.uid() and users.role = 'admin'));
create policy "Anyone can view published lessons" on public.lessons for select
  using (status = 'published' or exists (select 1 from users where users.id = auth.uid() and users.role = 'admin'));
create policy "Admins can view all progress" on public.user_progress for select
  using (exists (select 1 from users where users.id = auth.uid() and users.role = 'admin'));
create policy "Users can manage own progress" on public.user_progress for all
  using (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lessons_materials', 'lessons_materials', true, 52428800, array['application/pdf']);
create policy lessons_materials_read on storage.objects
  for select to authenticated using (bucket_id = 'lessons_materials');
create policy lessons_materials_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'lessons_materials' and is_admin());
create policy lessons_materials_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'lessons_materials' and is_admin());
notify pgrst, 'reload schema';
