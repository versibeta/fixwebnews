-- Run once in Supabase SQL Editor (existing profiles and news tables required).
create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 slug text not null unique,
 description text not null default '',
 parent_id uuid references public.categories(id) on delete restrict,
 sort_order integer not null default 0,
 active boolean not null default true,
 show_in_navigation boolean not null default true,
 show_on_home boolean not null default true,
 constraint categories_not_self check (parent_id is null or parent_id <> id)
);
alter table public.categories enable row level security;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
create policy categories_read on public.categories for select using (active or exists (select 1 from public.profiles p where p.id = auth.uid() and not coalesce(p.is_banned,false) and p.role in ('admin','super_user')));
create policy categories_insert on public.categories for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and not coalesce(p.is_banned,false) and p.role in ('admin','super_user')));
create policy categories_update on public.categories for update to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and not coalesce(p.is_banned,false) and p.role in ('admin','super_user'))) with check (exists (select 1 from public.profiles p where p.id = auth.uid() and not coalesce(p.is_banned,false) and p.role in ('admin','super_user')));
create policy categories_delete on public.categories for delete to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and not coalesce(p.is_banned,false) and p.role in ('admin','super_user')));
insert into public.categories(title,slug,description,sort_order) values
('Editorial','editorial','News, articles and knowledge',1),
('Experiments','experiments','Research and exploration',2),
('Projects','projects','Ideas and proposals',3),
('AI & Technology','technology','AI, programming and software',4),
('Digital Tools','digital-tools','Interactive applications',5),
('Partnerships','partnerships','Collaboration and opportunities',6)
on conflict(slug) do nothing;
