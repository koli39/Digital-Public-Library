-- Digital Public Library & Book Exchange System
-- Run this entire script in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null,
  title text not null check (char_length(title) between 1 and 120),
  author text not null check (char_length(author) between 1 and 100),
  category text not null,
  condition text not null default 'Good',
  listing_type text not null check (listing_type in ('Donate','Exchange')),
  area text not null,
  wanted text not null default '',
  description text not null default '',
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.book_requests (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  book_title text not null,
  requester_id uuid not null references auth.users(id) on delete cascade,
  requester_name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null,
  status text not null default 'Pending' check (status in ('Pending','Accepted','Declined')),
  created_at timestamptz not null default now(),
  constraint no_self_request check (requester_id <> owner_id)
);

create index if not exists books_available_created_idx on public.books(available, created_at desc);
create index if not exists book_requests_owner_idx on public.book_requests(owner_id, created_at desc);
create index if not exists book_requests_requester_idx on public.book_requests(requester_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.book_requests enable row level security;

drop policy if exists "Profiles visible to signed-in members" on public.profiles;
create policy "Profiles visible to signed-in members" on public.profiles
for select to authenticated using (true);
drop policy if exists "Members create own profile" on public.profiles;
create policy "Members create own profile" on public.profiles
for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Members update own profile" on public.profiles;
create policy "Members update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Signed-in members view books" on public.books;
create policy "Signed-in members view books" on public.books
for select to authenticated using (true);
drop policy if exists "Members add own books" on public.books;
create policy "Members add own books" on public.books
for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists "Owners update own books" on public.books;
create policy "Owners update own books" on public.books
for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Owners delete own books" on public.books;
create policy "Owners delete own books" on public.books
for delete to authenticated using (auth.uid() = owner_id);

drop policy if exists "Request participants can view" on public.book_requests;
create policy "Request participants can view" on public.book_requests
for select to authenticated using (auth.uid() = requester_id or auth.uid() = owner_id);
drop policy if exists "Members can request another member's book" on public.book_requests;
create policy "Members can request another member's book" on public.book_requests
for insert to authenticated with check (
  auth.uid() = requester_id and auth.uid() <> owner_id
  and exists (
    select 1 from public.books b
    where b.id = book_id and b.owner_id = owner_id and b.available = true
  )
);
drop policy if exists "Owners can respond to their requests" on public.book_requests;
create policy "Owners can respond to their requests" on public.book_requests
for update to authenticated using (auth.uid() = owner_id)
with check (auth.uid() = owner_id and status in ('Accepted','Declined'));

-- Create a profile automatically after a new account is registered.
create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name',''), split_part(new.email,'@',1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

-- Important: in Supabase Authentication settings, enable email confirmation
-- if desired. For a classroom demo, you may disable it to simplify testing.
