-- Run once in Supabase SQL Editor.
ALTER TABLE public.news
  ADD COLUMN IF NOT EXISTS content_source text NOT NULL DEFAULT 'editor',
  ADD COLUMN IF NOT EXISTS content_html text,
  ADD COLUMN IF NOT EXISTS content_url text;
