-- calcular.ar · Frescura de los datos vivos para el panel de admin. Re-ejecutable.
-- La escribe scripts/datos-vivos/frescura.ts al final de cada corrida de datos-vivos con la foto del
-- semáforo (scripts/vigia/check-datos-vencen.ts); la lee /dashboard/frescura. Va a la base y no al repo
-- para que una foto nueva por día no sea un commit ni un deploy por día.

set lock_timeout = '5s';

create table if not exists public.ca_frescura (
  campo text primary key check (char_length(campo) between 1 and 200),
  clave text check (char_length(clave) <= 60),
  valor_actual text not null default '' check (char_length(valor_actual) <= 500),
  vence date,
  vence_texto text not null default '' check (char_length(vence_texto) <= 200),
  accion text not null default '' check (char_length(accion) <= 1000),
  esperando_fuente text check (char_length(esperando_fuente) <= 500),
  visto_el timestamptz not null default now()
);
alter table public.ca_frescura enable row level security;
alter table public.ca_frescura force row level security;
revoke all on table public.ca_frescura from public, anon, authenticated;
grant select, insert, update, delete on table public.ca_frescura to service_role;
