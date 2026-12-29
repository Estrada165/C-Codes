-- StreamPanel · v3.3 (ya aplicado en producción el 28/12/2026 — guardado como registro)
-- 1) Índices de rendimiento (no modifican datos)
create index if not exists assignments_invite_code_id_idx on public.assignments (invite_code_id);
create index if not exists assignments_platform_id_idx    on public.assignments (platform_id);
create index if not exists assignments_provider_id_idx    on public.assignments (provider_id);
create index if not exists codes_log_email_plat_time_idx  on public.codes_log (email_id, platform_id, created_at desc);
create index if not exists codes_log_user_time_idx        on public.codes_log (user_id, created_at desc);
create index if not exists codes_log_platform_id_idx      on public.codes_log (platform_id);
create index if not exists codes_log_created_at_idx       on public.codes_log (created_at desc);
create index if not exists emails_user_id_idx             on public.emails (user_id);
create index if not exists vinculations_email_id_idx      on public.vinculations (email_id);
create index if not exists vinculations_platform_id_idx   on public.vinculations (platform_id);
create index if not exists users_provider_id_idx          on public.users (provider_id);
create index if not exists users_invite_code_idx          on public.users (invite_code);
create index if not exists invite_codes_provider_id_idx   on public.invite_codes (provider_id);

-- 2) Estado del sistema: configuración del reinicio e historial
create table if not exists public.system_config (
  key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now()
);
create table if not exists public.system_restarts (
  id bigserial primary key, at timestamptz not null default now(), reason text not null, ok boolean, detail text
);
create index if not exists system_restarts_at_idx on public.system_restarts (at desc);
alter table public.system_config   enable row level security;
alter table public.system_restarts enable row level security;
insert into public.system_config (key, value)
values ('restart', '{"schedule":"weekly","weekday":1,"hour":3,"heal":true}') on conflict (key) do nothing;

-- 3) v3.4 · Registro de actividad (aplicado 28/12/2026)
create table if not exists public.audit_log (
  id bigserial primary key, at timestamptz not null default now(), user_id uuid, user_name text, role text,
  method text not null, route text not null, section text, target text, status int, detail jsonb, ip text
);
create index if not exists audit_log_at_idx      on public.audit_log (at desc);
create index if not exists audit_log_user_idx    on public.audit_log (user_id, at desc);
create index if not exists audit_log_section_idx on public.audit_log (section, at desc);
alter table public.audit_log enable row level security;
-- Limpieza: configuración en system_config (key 'retention'). Primera limpieza manual: codes_log < 2026-11-01 (Lima).
