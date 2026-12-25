alter table users add column if not exists role text not null default 'user';

alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('user', 'admin'));

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  category text not null check (category in ('activity', 'security', 'system')),
  severity text not null check (severity in ('info', 'warn', 'error', 'critical')),
  status text not null,
  action text not null check (char_length(action) <= 60),
  actor_id uuid references users(id) on delete set null,
  ip text not null,
  user_agent text,
  method text,
  path text,
  target text,
  details jsonb not null default '{}'::jsonb
);

create index if not exists audit_logs_created_idx on audit_logs(created_at desc);
create index if not exists audit_logs_category_idx on audit_logs(category, created_at desc);
create index if not exists audit_logs_ip_idx on audit_logs(ip, created_at desc);

create table if not exists blocked_ips (
  ip text primary key,
  reason text not null,
  blocked_until timestamptz not null,
  blocked_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table audit_logs enable row level security;
alter table blocked_ips enable row level security;
