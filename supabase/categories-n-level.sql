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


-- Delete categories only through this guarded RPC. The UI hides the button
-- for non-empty categories; this function is the authoritative server check.
drop policy if exists categories_delete on public.categories;
create policy categories_delete on public.categories
for delete to authenticated using (false);

create or replace function public.delete_empty_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_title text;
  affected integer;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and not coalesce(p.is_banned, false)
      and p.role in ('admin', 'super_user')
  ) then
    raise exception 'Anda tidak memiliki izin menghapus kategori';
  end if;

  perform pg_advisory_xact_lock(81720461);

  select title into target_title
  from public.categories
  where id = p_category_id
  for update;

  if target_title is null then
    raise exception 'Kategori tidak ditemukan';
  end if;

  if exists (select 1 from public.categories where parent_id = p_category_id) then
    raise exception 'Kategori masih memiliki subkategori';
  end if;

  if exists (select 1 from public.news where category = target_title) then
    raise exception 'Kategori masih digunakan oleh artikel';
  end if;

  delete from public.categories where id = p_category_id;
  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'Kategori gagal dihapus';
  end if;
end;
$$;

revoke all on function public.delete_empty_category(uuid) from public;
grant execute on function public.delete_empty_category(uuid) to authenticated;
