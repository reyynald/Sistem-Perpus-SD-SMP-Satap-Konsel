-- Jalankan seluruh script ini di Supabase > SQL Editor.
-- Script ini membuat daftar akun petugas yang diizinkan.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  role text not null default 'petugas' check (role in ('admin', 'petugas')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Pengguna hanya dapat membaca profilnya sendiri.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile"
on public.profiles for select
to authenticated
using (auth.uid() = id);

-- Tidak ada policy INSERT/UPDATE/DELETE dari browser.
-- Perubahan akun dilakukan lewat Dashboard Supabase atau backend tepercaya.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, is_active)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email, '@', 1)),
    'petugas',
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Memastikan anonymous visitor tidak memiliki akses tabel.
revoke all on table public.profiles from anon;
grant select on table public.profiles to authenticated;
