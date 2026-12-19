-- Lock the demo: nobody can add, change or delete inquiries. Everyone can still READ.
-- Run once in the Supabase SQL editor. Safe to run again.

-- 1) Visitors can no longer send inquiries (the website form never sends anyway).
drop policy if exists "visitors send inquiries" on public.inquiries;
drop policy if exists "visitors upload inquiry images" on storage.objects;

-- 2) Admins can no longer update or delete inquiries or their images.
drop policy if exists "admins update" on public.inquiries;
drop policy if exists "admins delete" on public.inquiries;
drop policy if exists "admins delete inquiry images" on storage.objects;

-- Reading stays on: "admins read" (and "viewers read demo inquiries" if you ran demo-viewer.sql).

-- To undo later, re-run the matching "create policy" lines from schema.sql.
