-- ============================================================
-- Fiesta Catering Co. — Supabase Database Schema
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";


-- ============================================================
-- QUOTES
-- Stores every customer quote request submitted via the form.
-- ============================================================
create table if not exists quotes (
  id                uuid primary key default uuid_generate_v4(),
  quote_id          text unique not null,          -- human-readable, e.g. ST-12345
  customer_name     text not null,
  email             text not null,
  phone             text not null,
  event_date        date not null,
  event_city        text not null,
  guest_count       integer not null,
  package_name      text not null,                 -- 'Basic' | 'Complete' | 'Supreme'
  package_price     numeric(10,2) not null,
  meat_1            text not null,
  meat_2            text not null,
  meat_3            text not null,
  meat_4            text,                          -- optional 4th protein (triggers upcharge if basic)
  guac              boolean default false,
  hotdogs           boolean default false,
  elotes            boolean default false,
  esquites          boolean default false,
  aguas_qty         integer default 0,
  agua_flavors      text,
  contact_time      text,
  contact_method    text,
  comments          text,
  mailing_list      boolean default false,
  subtotal          numeric(10,2) not null,
  tax               numeric(10,2) not null,
  total             numeric(10,2) not null,
  status            text default 'new'
                      check (status in ('new', 'contacted', 'booked', 'cancelled')),
  admin_notes       text,
  created_at        timestamptz default now()
);


-- ============================================================
-- INGREDIENTS
-- Proteins and add-ons that the admin can toggle on/off.
-- When is_active = false, the item is hidden from the quote form.
-- ============================================================
create table if not exists ingredients (
  id             uuid primary key default uuid_generate_v4(),
  name           text not null unique,
  category       text not null check (category in ('protein', 'addon', 'drink')),
  is_active      boolean default true,
  is_premium     boolean default false,   -- premium proteins always trigger a surcharge
  surcharge      numeric(10,2) default 0, -- per-guest upcharge in dollars
  display_order  integer default 0,
  created_at     timestamptz default now()
);

-- Seed default menu items
insert into ingredients (name, category, is_active, is_premium, surcharge, display_order) values
  -- Basic proteins (no surcharge for 3, +$1/guest for a 4th basic)
  ('Chicken',            'protein', true, false, 0.00, 1),
  ('Steak',              'protein', true, false, 0.00, 2),
  ('Pork (Al Pastor)',   'protein', true, false, 0.00, 3),
  -- Premium proteins (surcharge applies even at quantity 1)
  ('Birria',             'protein', true, true,  2.00, 4),
  ('Chicken Breast',     'protein', true, true,  1.00, 5),
  ('Shrimp',             'protein', true, true,  2.00, 6),
  ('Fish (Tilapia)',     'protein', true, true,  2.00, 7),
  ('Halal Chicken',      'protein', true, true,  2.00, 8),
  ('Halal Steak',        'protein', true, true,  2.00, 9),
  -- Add-ons (per-guest flat surcharge)
  ('Fresh Guacamole',    'addon',   true, false, 2.00, 1),
  ('LA Street Dogs',     'addon',   true, false, 8.00, 2),
  ('Elotes',             'addon',   true, false, 5.00, 3),
  ('Esquites',           'addon',   true, false, 6.00, 4),
  -- Drinks (flat price per unit, not per guest)
  ('Aguas Frescas',      'drink',   true, false, 60.00, 1)
on conflict (name) do nothing;


-- ============================================================
-- BLOCKED DATES
-- Admin marks dates as unavailable; the quote form disallows them.
-- ============================================================
create table if not exists blocked_dates (
  id         uuid primary key default uuid_generate_v4(),
  date       date not null unique,
  reason     text,
  created_at timestamptz default now()
);


-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table quotes        enable row level security;
alter table ingredients   enable row level security;
alter table blocked_dates enable row level security;

-- Quotes: anyone can insert (API route uses service role, which bypasses RLS,
-- but this policy also allows direct anon inserts as a fallback).
-- Only authenticated admins can read / update / delete.
create policy "Public can submit quotes"
  on quotes for insert to anon, authenticated
  with check (true);

create policy "Admins can view all quotes"
  on quotes for select to authenticated
  using (true);

create policy "Admins can update quotes"
  on quotes for update to authenticated
  using (true);

create policy "Admins can delete quotes"
  on quotes for delete to authenticated
  using (true);

-- Ingredients: public read (so the form can show only active items),
-- admin full control.
create policy "Public can view ingredients"
  on ingredients for select to anon, authenticated
  using (true);

create policy "Admins can manage ingredients"
  on ingredients for all to authenticated
  using (true)
  with check (true);

-- Blocked dates: public read (form uses these to disable date picker),
-- admin full control.
create policy "Public can view blocked dates"
  on blocked_dates for select to anon, authenticated
  using (true);

create policy "Admins can manage blocked dates"
  on blocked_dates for all to authenticated
  using (true)
  with check (true);
