-- ============================================================
-- Fiesta Catering Co. — Schema Additions (run AFTER schema.sql)
-- ============================================================

-- ── event_staff ──────────────────────────────────────────────
-- Stores staff notes and optional file attachment per event date.
-- One row per calendar date (upsert on conflict).
create table if not exists event_staff (
  id              uuid primary key default uuid_generate_v4(),
  date            date not null unique,
  notes           text,
  attachment_url  text,   -- Supabase Storage public URL
  attachment_name text,   -- original filename for display
  updated_at      timestamptz default now(),
  created_at      timestamptz default now()
);

alter table event_staff enable row level security;

create policy "Admins can manage event staff"
  on event_staff for all to authenticated
  using (true)
  with check (true);


-- ============================================================
-- STAFF MEMBERS
-- Tracks catering crew. PIN is used for /schedule page auth.
-- ============================================================
create table if not exists staff_members (
  id         uuid primary key default uuid_generate_v4(),
  name       text not null,
  email      text,
  phone      text,
  role       text,
  pin        text,          -- 4-digit PIN for /schedule page
  is_active  boolean default true,
  created_at timestamptz default now()
);

alter table staff_members enable row level security;

create policy "Admins can manage staff"
  on staff_members for all to authenticated
  using (true) with check (true);

-- Public read so /schedule page can look up staff by PIN (anon)
create policy "Public can view staff for schedule"
  on staff_members for select to anon, authenticated
  using (true);


-- ============================================================
-- EVENT STAFF ASSIGNMENTS
-- Which staff members work which event dates and times.
-- ============================================================
create table if not exists event_staff_assignments (
  id              uuid primary key default uuid_generate_v4(),
  event_date      date not null,
  staff_member_id uuid not null references staff_members(id) on delete cascade,
  role            text,     -- role override for this specific event
  start_time      time,
  end_time        time,
  created_at      timestamptz default now()
);

alter table event_staff_assignments enable row level security;

create policy "Admins can manage staff assignments"
  on event_staff_assignments for all to authenticated
  using (true) with check (true);

-- Public read so /schedule page can show shifts without login
create policy "Public can view staff assignments"
  on event_staff_assignments for select to anon, authenticated
  using (true);

-- ── Supabase Storage bucket ───────────────────────────────────
-- Create this bucket manually in the Supabase dashboard:
--
--   Storage → New bucket
--   Name: event-attachments
--   Public: YES (so admins can link to files without signed URLs)
--
-- Then add this storage policy in Storage → Policies:
--   Allow authenticated uploads to event-attachments
--   INSERT for (role() = 'authenticated')
--
-- Or paste this into the SQL editor after creating the bucket:

insert into storage.buckets (id, name, public)
values ('event-attachments', 'event-attachments', true)
on conflict (id) do nothing;

create policy "Authenticated users can upload event attachments"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'event-attachments');

create policy "Public can view event attachments"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'event-attachments');

create policy "Authenticated users can delete event attachments"
  on storage.objects for delete to authenticated
  using (bucket_id = 'event-attachments');
