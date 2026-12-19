-- Demo viewer: lets the public demo login (admin@gmail.com) look at SAMPLE inquiries only, read-only.
-- Run this once in the Supabase SQL editor. Real visitor submissions stay hidden from the demo login.

alter table public.inquiries add column if not exists is_demo boolean not null default false;

-- Mark the sample inquiry you added as demo data.
-- This marks EVERY row that exists right now, so run it while the sample is the only row
-- (check first with: select id, name, email from public.inquiries;).
update public.inquiries set is_demo = true;

-- Visitors can never create demo rows.
drop policy if exists "visitors send inquiries" on public.inquiries;
create policy "visitors send inquiries" on public.inquiries for insert to anon
  with check (status = 'Pending' and is_demo = false);

-- Viewers: read-only access to demo rows.
create table if not exists public.viewers (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.viewers enable row level security;
create or replace function public.is_viewer() returns boolean
language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.viewers where user_id = auth.uid()) $$;
create policy "viewers see own row" on public.viewers for select to authenticated using (user_id = auth.uid());
create policy "viewers read demo inquiries" on public.inquiries for select to authenticated using (is_demo and public.is_viewer());

-- BEFORE the next two statements, make sure YOUR OWN real admin account is in public.admins:
-- insert into public.admins (user_id) select id from auth.users where email = 'YOUR-REAL-EMAIL';

-- Turn the public demo login into a viewer instead of an admin.
insert into public.viewers (user_id) select id from auth.users where email = 'admin@gmail.com' on conflict do nothing;
delete from public.admins where user_id in (select id from auth.users where email = 'admin@gmail.com');
