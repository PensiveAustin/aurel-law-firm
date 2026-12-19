# Aurel & Associates Law Offices (concept demo)

A fictional law firm website for San Jose City, Nueva Ecija. All people, numbers and contact details are made up.

## What is included
- Public site: hero, about with milestones, practice areas, attorney profiles, a fading testimonials carousel, searchable insights, FAQ, consultation form with Philippine phone validation and optional image attachments, a fixed inquiry button, 404 page
- Admin dashboard (`admin.html`): sign in, inquiry counts, search and filters, status updates, details view, delete with confirmation
- Supabase schema with Row Level Security (`supabase/schema.sql`)

## Demo admin for visitors
Run `supabase/demo-viewer.sql` once. It makes the public demo login (`admin@gmail.com`) a read-only viewer that can only see rows marked `is_demo`, so visitors' real submissions stay private. Changes made by the demo login are never saved.

## Live mode (current setting)
`js/config.js` has the Supabase keys, so the form saves inquiries and the admin page works. The privacy notice in `index.html` says so. To go back to demo mode, empty the keys in `js/config.js` and change the notice wording.

With no keys in `js/config.js`, the form validates but sends nothing, and the admin page asks you to connect Supabase.

## Connect Supabase
1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/schema.sql`.
3. In Authentication > Users, add your admin user with an email and password. In Authentication settings, turn off new signups.
4. Run the last commented line of the schema, with your admin email, to add yourself to `admins`.
5. In Project Settings > API, copy the project URL and the `anon` key into `js/config.js`.
6. Open `admin.html` and sign in.

The anon key is meant to be public because the security rules protect the data. Never put the `service_role` key anywhere in this repo.

## Structure
    index.html, admin.html, 404.html
    css/       styles.css, admin.css
    js/        main.js, admin.js, config.js
    supabase/  schema.sql

## Updating an existing database
If you created the table before the preferred attorney field was added, run the commented `alter table ... preferred_attorney` line at the bottom of `supabase/schema.sql`. Inquiries with No preference still save without it.
