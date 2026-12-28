-- StreamPanel v3 · Notificaciones push (NO destructivo: solo crea tablas nuevas)
-- Ejecutar una vez en el SQL Editor de Supabase.

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

-- Registro de avisos enviados (evita repetir el mismo aviso)
create table if not exists public.push_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  kind       text not null,          -- access | platform
  ref        text not null,          -- qué venció + cuántos días faltaban
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
