-- FixWebNews: explicit editorial format (Standard or WWHF).
-- Run once in Supabase SQL Editor.
ALTER TABLE public.news
  ADD COLUMN IF NOT EXISTS editorial_format text NOT NULL DEFAULT 'standard';

-- Preserve the tabbed presentation of legacy articles that already use WWHF headings.
UPDATE public.news
SET editorial_format = 'wwhf'
WHERE editorial_format = 'standard'
  AND narration ~* '(^|\n)##[[:space:]]*(WHAT|WHY|HOW|FIX)([[:space:]]|$)';

-- Restrict new values to the two supported editor modes.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'news_editorial_format_check'
      AND conrelid = 'public.news'::regclass
  ) THEN
    ALTER TABLE public.news
      ADD CONSTRAINT news_editorial_format_check
      CHECK (editorial_format IN ('standard', 'wwhf'));
  END IF;
END $$;
