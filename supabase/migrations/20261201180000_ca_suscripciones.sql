-- Suscripción a la planilla de convenio («tu planilla siempre al día»), cobrada con preapproval de
-- MercadoPago. MP es la fuente de verdad del estado y de los cobros: esta tabla guarda lo que MP no
-- sabe (a qué planilla corresponde, el token de los enlaces del mail, qué versión ya se le mandó).
-- Sólo la escribe el servidor con la service role; nadie más la lee.

set lock_timeout = '5s';

create table if not exists public.ca_suscripciones (
  id uuid primary key default gen_random_uuid(),
  mp_preapproval_id text unique,
  producto text not null check (producto in ('planilla-comercio', 'planilla-uocra', 'planilla-camioneros', 'planilla-casas-particulares')),
  plan text not null check (plan in ('mensual', 'anual')),
  email text not null check (char_length(email) <= 254),
  monto numeric(12, 2) not null check (monto > 0),
  estado text not null default 'iniciada' check (estado in ('iniciada', 'activa', 'pausada', 'pago_rechazado', 'cancelada')),
  token text not null check (char_length(token) >= 32),
  init_point text,
  desde text check (desde is null or char_length(desde) <= 120),
  huella_enviada text,
  factura_rechazo_avisada text,
  creada_at timestamptz not null default now(),
  activada_at timestamptz,
  cancelada_at timestamptz,
  ultimo_cobro_at timestamptz,
  proximo_cobro_at timestamptz,
  actualizada_at timestamptz not null default now()
);

create index if not exists ca_suscripciones_estado_idx on public.ca_suscripciones (estado, producto);

alter table public.ca_suscripciones enable row level security;
revoke all on public.ca_suscripciones from anon, authenticated;
grant all on public.ca_suscripciones to service_role;

update public.ca_ingreso_fuentes
   set estado = 'activa', falta = null, actualizado = now()
 where slug = 'suscripcion-planilla' and to_regclass('public.ca_ingreso_fuentes') is not null;
