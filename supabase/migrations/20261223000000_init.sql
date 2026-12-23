-- MINDO: טבלאות, הרשאות, RLS ואחסון. מריצים פעם אחת.
begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic text not null check (length(trim(topic)) between 1 and 300),
  objectives text not null check (length(trim(objectives)) between 1 and 3000),
  grade text not null check (length(grade) <= 40),
  duration_minutes int not null check (duration_minutes between 10 and 180),
  reliance_mode text not null check (reliance_mode in ('source_only', 'expanded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.projects (user_id, updated_at desc);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('pdf', 'docx', 'text')),
  file_name text,
  storage_path text,
  extracted_text text,
  created_at timestamptz not null default now(),
  -- מקור שייך תמיד לפרויקט של אותה משתמשת
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade,
  check (
    (kind = 'text' and storage_path is null and extracted_text is not null)
    or (kind <> 'text' and storage_path is not null)
  ),
  check (storage_path is null or starts_with(storage_path, user_id::text || '/'))
);
create index on public.sources (project_id);

create table public.outputs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null default auth.uid(),
  type text not null check (type in ('lesson_plan', 'worksheet')),
  content jsonb not null,
  version int not null default 1 check (version > 0),
  approved_at timestamptz not null default now(),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade,
  unique (project_id, type, version)
);

-- רישום הפקות להגבלה השבועית. נכתב רק על ידי השרת.
create table public.generation_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.generation_log (user_id, created_at);

-- עד 5 מקורות ו-150,000 תווים לפרויקט
create function public.check_source_limits() returns trigger
language plpgsql set search_path = '' as $$
declare
  other_count int;
  other_chars bigint;
begin
  perform 1 from public.projects where id = new.project_id for update;
  select count(*), coalesce(sum(length(extracted_text)), 0) into other_count, other_chars
    from public.sources where project_id = new.project_id and id <> new.id;
  if other_count >= 5 then
    raise exception 'too_many_sources';
  end if;
  if other_chars + coalesce(length(new.extracted_text), 0) > 150000 then
    raise exception 'sources_text_too_long';
  end if;
  return new;
end $$;
create trigger sources_limits before insert or update on public.sources
  for each row execute function public.check_source_limits();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

create function public.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do update set full_name = excluded.full_name;
  return new;
end $$;
create trigger on_auth_user_saved after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sync_profile();

insert into public.profiles (id, full_name)
  select id, raw_user_meta_data ->> 'full_name' from auth.users
  on conflict (id) do nothing;

-- הרשאות: אנונימי לא ניגש לכלום
revoke all on public.profiles, public.projects, public.sources, public.outputs, public.generation_log
  from anon, authenticated;
grant select on public.profiles, public.generation_log to authenticated;
grant select, insert, update, delete on public.projects, public.sources, public.outputs to authenticated;
grant all on public.profiles, public.projects, public.sources, public.outputs, public.generation_log
  to service_role;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.sources enable row level security;
alter table public.outputs enable row level security;
alter table public.generation_log enable row level security;

create policy own_rows on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy own_rows on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.sources for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.outputs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.generation_log for select to authenticated
  using (user_id = (select auth.uid()));

-- אחסון פרטי. הנתיב מתחיל תמיד במזהה המשתמשת.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sources', 'sources', false, 26214400, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

create policy sources_select_own on storage.objects for select to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy sources_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy sources_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
