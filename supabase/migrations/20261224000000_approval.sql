-- MINDO: אישור נרשמות על ידי מנהלת. מריצים פעם אחת, אחרי init.
begin;

alter table public.profiles add column approved_at timestamptz;
-- מי שכבר רשומה נשארת עם גישה
update public.profiles set approved_at = now();

-- למשתמשות יש הרשאת קריאה בלבד על profiles, לכן אי אפשר לאשר את עצמך
create function public.is_approved() returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and approved_at is not null
  )
$$;

-- restrictive: נדרש בנוסף למדיניות הבעלות הקיימת
create policy approved_only on public.projects as restrictive for all to authenticated
  using ((select public.is_approved())) with check ((select public.is_approved()));
create policy approved_only on public.sources as restrictive for all to authenticated
  using ((select public.is_approved())) with check ((select public.is_approved()));
create policy approved_only on public.outputs as restrictive for all to authenticated
  using ((select public.is_approved())) with check ((select public.is_approved()));
create policy sources_approved_only on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'sources' or (select public.is_approved()))
  with check (bucket_id <> 'sources' or (select public.is_approved()));

commit;
