-- =====================================================================
-- StreamPanel · Integración con StreamVault
-- Ejecutar UNA vez en Supabase → SQL Editor (proyecto de StreamPanel).
-- Es seguro ejecutarlo de nuevo: solo agrega lo que falta.
--
-- Qué agrega:
--   1. integration_tokens: la clave con la que la tienda StreamVault de un
--      proveedor habla con su StreamPanel (se guarda solo su huella, nunca la clave).
--   2. invite_codes.source / external_ref / meta: para saber si un acceso lo
--      creaste a mano o llegó por una venta de StreamVault, y de qué pedido.
-- No cambia ni borra nada de lo que ya existe.
-- =====================================================================

create table if not exists public.integration_tokens (
  id            uuid primary key default gen_random_uuid(),
  provider_id   uuid not null references public.users(id) on delete cascade,
  client        text not null default 'streamvault',
  token_hash    text not null unique,          -- sha256 de la clave
  token_hint    text,                          -- últimos 4 caracteres, para reconocerla
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
create index if not exists integration_tokens_provider_idx on public.integration_tokens (provider_id) where revoked_at is null;

-- El backend usa la service key: nadie más debe poder leer esta tabla
alter table public.integration_tokens enable row level security;

alter table public.invite_codes add column if not exists source       text not null default 'manual';
alter table public.invite_codes add column if not exists external_ref text;
alter table public.invite_codes add column if not exists meta         jsonb;

-- Un pedido de StreamVault = un solo acceso (evita duplicados si se reintenta)
create unique index if not exists invite_codes_source_ref_uidx
  on public.invite_codes (source, external_ref) where external_ref is not null;
create index if not exists invite_codes_source_idx on public.invite_codes (provider_id, source);
