-- MINDO: תוצר נוסף, מראה לוח. מריצים פעם אחת.
begin;
alter table public.outputs drop constraint outputs_type_check;
alter table public.outputs add constraint outputs_type_check
  check (type in ('lesson_plan', 'worksheet', 'board'));
commit;
