-- SlotHawk Database Schema
-- Run in Supabase SQL editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- User preferences for appointment monitoring
create table if not exists user_preferences (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  phone text,
  service_type text not null default 'DRIVER_LICENSE',
  preferred_locations text[] not null default '{}',
  max_travel_miles integer not null default 30,
  earliest_date date not null,
  latest_date date not null,
  preferred_days text[] not null default '{}', -- ['Monday','Tuesday',...]
  preferred_time_start time not null default '08:00',
  preferred_time_end time not null default '17:00',
  min_improvement_days integer not null default 7,
  monitoring_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Current booked appointments
create table if not exists appointments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  appointment_date date not null,
  appointment_time time not null,
  location_name text not null,
  location_address text,
  confirmation_number text,
  service_type text not null,
  status text not null default 'ACTIVE', -- ACTIVE | CANCELLED | COMPLETED | SUPERSEDED
  booked_via text not null default 'MANUAL', -- MANUAL | AUTO
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Booking history log
create table if not exists booking_history (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  old_appointment_id uuid references appointments(id),
  new_appointment_id uuid references appointments(id),
  old_date date,
  old_time time,
  old_location text,
  new_date date not null,
  new_time time not null,
  new_location text not null,
  days_improvement integer,
  trigger_reason text, -- 'BETTER_SLOT_FOUND' | 'MANUAL'
  notification_sms_sent boolean default false,
  notification_email_sent boolean default false,
  created_at timestamptz not null default now()
);

-- Monitor run log (for debugging and status display)
create table if not exists monitor_log (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  checked_at timestamptz not null default now(),
  locations_checked text[],
  slots_found integer default 0,
  best_slot_date date,
  action_taken text, -- 'NONE' | 'REBOOKED' | 'ERROR'
  error_message text
);

-- Notification log
create table if not exists notification_log (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null, -- 'SMS' | 'EMAIL'
  status text not null, -- 'SENT' | 'FAILED'
  subject text,
  body text,
  error text,
  created_at timestamptz not null default now()
);

-- Subscription tier (paid-tier-ready, all free now)
create table if not exists user_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  tier text not null default 'FREE', -- FREE | PRO | ELITE
  monitor_interval_minutes integer not null default 15,
  max_locations integer not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row Level Security
alter table user_preferences enable row level security;
alter table appointments enable row level security;
alter table booking_history enable row level security;
alter table monitor_log enable row level security;
alter table notification_log enable row level security;
alter table user_subscriptions enable row level security;

-- RLS Policies
create policy "Users can manage own preferences" on user_preferences
  for all using (auth.uid() = user_id);

create policy "Users can manage own appointments" on appointments
  for all using (auth.uid() = user_id);

create policy "Users can view own booking history" on booking_history
  for select using (auth.uid() = user_id);

create policy "Users can view own monitor log" on monitor_log
  for select using (auth.uid() = user_id);

create policy "Users can view own notifications" on notification_log
  for select using (auth.uid() = user_id);

create policy "Users can view own subscription" on user_subscriptions
  for select using (auth.uid() = user_id);

-- Service role bypass (for backend)
create policy "Service role full access preferences" on user_preferences
  for all using (auth.role() = 'service_role');

create policy "Service role full access appointments" on appointments
  for all using (auth.role() = 'service_role');

create policy "Service role full access booking_history" on booking_history
  for all using (auth.role() = 'service_role');

create policy "Service role full access monitor_log" on monitor_log
  for all using (auth.role() = 'service_role');

create policy "Service role full access notification_log" on notification_log
  for all using (auth.role() = 'service_role');

create policy "Service role full access subscriptions" on user_subscriptions
  for all using (auth.role() = 'service_role');

-- Auto-create subscription row on signup
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into user_subscriptions (user_id) values (new.id);
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- Updated_at trigger
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger update_user_preferences_updated_at
  before update on user_preferences
  for each row execute procedure update_updated_at();

create trigger update_appointments_updated_at
  before update on appointments
  for each row execute procedure update_updated_at();
