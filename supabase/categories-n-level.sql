-- Run after categories.sql. Safe to run again.
create or replace function public.check_category_hierarchy() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Serialize hierarchy changes to avoid concurrent moves creating cycles.
  perform pg_advisory_xact_lock(81720461);
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id then raise exception 'Kategori tidak boleh menjadi induk sendiri'; end if;
  if exists (
    with recursive ancestors as (
      select id, parent_id, array[id] as visited from public.categories where id = new.parent_id
      union all
      select c.id, c.parent_id, a.visited || c.id
      from public.categories c join ancestors a on c.id = a.parent_id
      where not c.id = any(a.visited)
    ) select 1 from ancestors where id = new.id
  ) then raise exception 'Kategori tidak boleh dipindah ke turunannya'; end if;
  return new;
end;
$$;
drop trigger if exists categories_hierarchy_guard on public.categories;
create trigger categories_hierarchy_guard before insert or update of parent_id on public.categories
for each row execute function public.check_category_hierarchy();
create index if not exists categories_parent_order_idx on public.categories(parent_id, sort_order);
