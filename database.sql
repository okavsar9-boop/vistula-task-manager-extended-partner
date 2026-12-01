-- Run in a new Supabase project dedicated to this assignment.
begin;
create table public.categories (
  id bigint generated always as identity primary key,
  name text not null unique check (btrim(name) <> '')
);
create table public.tasks (
  id bigint generated always as identity primary key,
  title text not null check (btrim(title) <> ''),
  description text,
  completed boolean not null default false,
  category_id bigint not null references public.categories(id)
);
create index tasks_category_id_idx on public.tasks(category_id);

alter table public.categories enable row level security;
alter table public.tasks enable row level security;
revoke all on public.categories, public.tasks from anon, authenticated;
grant select, insert on public.categories to anon;
grant select, insert, update, delete on public.tasks to anon;
grant usage on sequence public.categories_id_seq, public.tasks_id_seq to anon;

create policy "Demo category read" on public.categories for select to anon using (true);
create policy "Demo category create" on public.categories for insert to anon with check (true);
create policy "Demo task read" on public.tasks for select to anon using (true);
create policy "Demo task create" on public.tasks for insert to anon with check (true);
create policy "Demo task update" on public.tasks for update to anon using (true) with check (true);
create policy "Demo task delete" on public.tasks for delete to anon using (true);

insert into public.categories (name) values ('University'), ('Work'), ('Personal');
commit;
