create extension if not exists citext;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 80),
  email citext not null unique check (char_length(email) <= 254),
  password_hash text not null,
  failed_logins integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_user_idx on sessions(user_id);

create table if not exists reset_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  attempts integer not null default 0,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists reset_codes_user_idx on reset_codes(user_id);

create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  term text check (term is null or char_length(term) <= 30),
  units numeric(3,1) not null check (units >= 0.5 and units <= 10),
  status text not null check (status in ('done', 'ongoing', 'inc')),
  grade numeric(3,2) check (grade is null or grade in (1.00, 1.25, 1.50, 1.75, 2.00, 2.25, 2.50, 2.75, 3.00, 5.00)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'done' and grade is not null) or (status <> 'done' and grade is null))
);

create index if not exists subjects_user_idx on subjects(user_id);

alter table users enable row level security;
alter table sessions enable row level security;
alter table reset_codes enable row level security;
alter table subjects enable row level security;
