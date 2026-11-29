-- Per-user toggle for the VSA Trends business module.
-- New accounts start with it hidden; accounts that already exist keep it.
alter table public.profiles add column if not exists show_business boolean not null default false;
update public.profiles set show_business = true where created_at < '2026-11-29 12:00:00+00';
