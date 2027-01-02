begin;
create table if not exists public.news_comments (
 id uuid primary key default gen_random_uuid(),
 news_slug text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 parent_id uuid references public.news_comments(id) on delete cascade,
 author_name text not null default 'Pengguna',
 body text not null check (char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index if not exists news_comments_article_idx on public.news_comments(news_slug,created_at);
create or replace function public.comment_published(s text) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.news where slug=s and status='published')
$$;
create or replace function public.comment_allowed() returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and exists(select 1 from public.profiles where id=auth.uid() and coalesce(is_banned,false)=false)
$$;
create or replace function public.comment_staff() returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and coalesce(is_banned,false)=false and role::text in ('editor','admin','super_user'))
$$;
create or replace function public.prepare_news_comment() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
  new.user_id:=auth.uid();
  select coalesce(nullif(full_name,''),'Pengguna') into new.author_name from public.profiles where id=auth.uid();
  new.author_name:=coalesce(new.author_name,'Pengguna');
  new.created_at:=now();
  if new.parent_id is not null and not exists(select 1 from public.news_comments c where c.id=new.parent_id and c.news_slug=new.news_slug and c.parent_id is null) then
   raise exception 'Balasan harus pada komentar utama artikel yang sama';
  end if;
 else
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id or new.news_slug is distinct from old.news_slug or new.parent_id is distinct from old.parent_id or new.author_name is distinct from old.author_name or new.created_at is distinct from old.created_at then
   raise exception 'Hanya isi komentar yang dapat diubah';
  end if;
 end if;
 return new;
end $$;
drop trigger if exists prepare_news_comment on public.news_comments;
create trigger prepare_news_comment before insert or update on public.news_comments for each row execute function public.prepare_news_comment();
alter table public.news_comments enable row level security;
grant select on public.news_comments to anon,authenticated;
grant insert,update,delete on public.news_comments to authenticated;
drop policy if exists comments_read on public.news_comments;
create policy comments_read on public.news_comments for select to anon,authenticated using(public.comment_published(news_slug));
drop policy if exists comments_insert on public.news_comments;
create policy comments_insert on public.news_comments for insert to authenticated with check(user_id=auth.uid() and public.comment_allowed() and public.comment_published(news_slug));
drop policy if exists comments_update on public.news_comments;
create policy comments_update on public.news_comments for update to authenticated using(user_id=auth.uid() and public.comment_allowed()) with check(user_id=auth.uid() and public.comment_allowed());
drop policy if exists comments_delete on public.news_comments;
create policy comments_delete on public.news_comments for delete to authenticated using(public.comment_allowed() and (user_id=auth.uid() or public.comment_staff()));
commit;
