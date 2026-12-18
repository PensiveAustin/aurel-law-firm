-- Run in the Supabase SQL editor.
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 160),
  phone text not null check (char_length(phone) between 7 and 30),
  area text not null check (char_length(area) <= 60),
  subject text not null check (char_length(subject) between 3 and 160),
  concern text not null check (char_length(concern) between 20 and 4000),
  preferred_date date,
  contact_method text not null default 'Email' check (contact_method in ('Email','Phone')),
  status text not null default 'Pending' check (status in ('Pending','In Review','Contacted','Closed')),
  attachments text[] not null default '{}' check (cardinality(attachments) <= 3),
  preferred_attorney text check (char_length(preferred_attorney) <= 80)
);
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);

alter table public.inquiries enable row level security;
alter table public.admins enable row level security;

create function public.is_admin() returns boolean
language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- Visitors can only add new, pending inquiries. They cannot read anything.
create policy "visitors send inquiries" on public.inquiries for insert to anon with check (status = 'Pending');
create policy "admins read" on public.inquiries for select to authenticated using (public.is_admin());
create policy "admins update" on public.inquiries for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete" on public.inquiries for delete to authenticated using (public.is_admin());
create policy "admins see own row" on public.admins for select to authenticated using (user_id = auth.uid());

-- After creating your admin user in Authentication > Users, run:
-- insert into public.admins (user_id) select id from auth.users where email = 'YOUR-ADMIN-EMAIL';

-- Private storage for optional image attachments (5 MB, images only).
-- If your table already exists, first run: alter table public.inquiries add column attachments text[] not null default '{}' check (cardinality(attachments) <= 3);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inquiry-files', 'inquiry-files', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "visitors upload inquiry images" on storage.objects for insert to anon with check (bucket_id = 'inquiry-files');
create policy "admins read inquiry images" on storage.objects for select to authenticated using (bucket_id = 'inquiry-files' and public.is_admin());
create policy "admins delete inquiry images" on storage.objects for delete to authenticated using (bucket_id = 'inquiry-files' and public.is_admin());

-- If your table already exists, add the preferred attorney column:
-- alter table public.inquiries add column if not exists preferred_attorney text check (char_length(preferred_attorney) <= 80);

-- Admin dashboard upgrade (run once): read/unread tracking and live notifications.
-- alter table public.inquiries add column if not exists is_read boolean not null default false;
-- alter publication supabase_realtime add table public.inquiries;
