-- Liquidador mensual de casas particulares: el empleador carga a su empleada una vez y recibe cada mes el
-- recibo en PDF, el aguinaldo cuando toca y el aviso de aportes. Escribe sólo el servidor (service role):
-- las políticas de lectura existen para que una consulta con la sesión del usuario no vea lo de otro.

create table if not exists public.ca_liq_cuentas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  nombre text,
  cuit text,
  sub_estado text not null default 'prueba'
    check (sub_estado in ('prueba', 'pendiente', 'activa', 'pausada', 'cancelada')),
  mp_preapproval_id text unique,
  sub_monto numeric,
  sub_desde timestamptz,
  sub_actualizado_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ca_liq_empleadas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ca_liq_cuentas (user_id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  cuil text check (cuil is null or cuil ~ '^\d{2}-?\d{8}-?\d$'),
  categoria_id text not null check (categoria_id in ('supervisor', 'tareas-especificas', 'caseros', 'asistencia-personas', 'tareas-generales')),
  modalidad text not null check (modalidad in ('con-retiro', 'sin-retiro')),
  horas_semanales numeric not null check (horas_semanales > 0 and horas_semanales <= 48),
  zona_desfavorable boolean not null default false,
  condicion text not null default 'activo-mayor-18' check (condicion in ('activo-mayor-18', 'activo-menor-18', 'jubilado')),
  fecha_ingreso date not null,
  fecha_egreso date,
  motivo_egreso text check (motivo_egreso is null or motivo_egreso in ('despido', 'renuncia', 'mutuo-acuerdo')),
  baja_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ca_liq_empleadas_user_idx on public.ca_liq_empleadas (user_id);

create table if not exists public.ca_liq_recibos (
  id uuid primary key default gen_random_uuid(),
  empleada_id uuid not null references public.ca_liq_empleadas (id) on delete cascade,
  user_id uuid not null references public.ca_liq_cuentas (user_id) on delete cascade,
  periodo text not null check (periodo ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  tipo text not null default 'mensual' check (tipo in ('mensual', 'final')),
  total numeric not null,
  datos jsonb not null,
  gratis boolean not null default false,
  enviado_at timestamptz,
  created_at timestamptz not null default now(),
  unique (empleada_id, periodo, tipo)
);
create index if not exists ca_liq_recibos_user_idx on public.ca_liq_recibos (user_id, created_at desc);

-- Un cobro de MP por fila: el pk es el id del pago, así el cron y el webhook no lo asientan dos veces.
create table if not exists public.ca_liq_cobros (
  mp_pago_id text primary key,
  user_id uuid references public.ca_liq_cuentas (user_id) on delete set null,
  preapproval_id text not null,
  monto numeric not null,
  estado text not null,
  pagado_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.ca_liq_cuentas enable row level security;
alter table public.ca_liq_empleadas enable row level security;
alter table public.ca_liq_recibos enable row level security;
alter table public.ca_liq_cobros enable row level security;

drop policy if exists ca_liq_cuentas_propia on public.ca_liq_cuentas;
create policy ca_liq_cuentas_propia on public.ca_liq_cuentas for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ca_liq_empleadas_propia on public.ca_liq_empleadas;
create policy ca_liq_empleadas_propia on public.ca_liq_empleadas for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ca_liq_recibos_propio on public.ca_liq_recibos;
create policy ca_liq_recibos_propio on public.ca_liq_recibos for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.ca_liq_cuentas, public.ca_liq_empleadas, public.ca_liq_recibos, public.ca_liq_cobros from anon;
revoke insert, update, delete on public.ca_liq_cuentas, public.ca_liq_empleadas, public.ca_liq_recibos from authenticated;
revoke all on public.ca_liq_cobros from authenticated;
grant select on public.ca_liq_cuentas, public.ca_liq_empleadas, public.ca_liq_recibos to authenticated;
grant all on public.ca_liq_cuentas, public.ca_liq_empleadas, public.ca_liq_recibos, public.ca_liq_cobros to service_role;

create index if not exists ca_liq_cobros_user_idx on public.ca_liq_cobros (user_id);
drop policy if exists ca_liq_cobros_propio on public.ca_liq_cobros;
create policy ca_liq_cobros_propio on public.ca_liq_cobros for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.ca_liq_cobros to authenticated;

alter table public.ca_liq_empleadas add column if not exists sueldo_pactado numeric check (sueldo_pactado is null or sueldo_pactado > 0);
alter table public.ca_liq_recibos add column if not exists aviso_aportes_at timestamptz;

alter table public.ca_liq_cuentas force row level security;
alter table public.ca_liq_empleadas force row level security;
alter table public.ca_liq_recibos force row level security;
alter table public.ca_liq_cobros force row level security;
