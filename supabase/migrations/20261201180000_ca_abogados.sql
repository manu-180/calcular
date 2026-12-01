-- calcular.ar · «Que un abogado laboralista revise tu caso». El trabajador que calcula su despido
-- deja sus datos con consentimiento expreso y el pedido va solo al estudio adherido de su provincia.
--
-- El estudio paga una cuota fija mensual de publicidad por provincia, nunca por contacto ni por caso:
-- el art. 17 del Código de Ética del CPACF le prohíbe al abogado usar «gestores o corredores para
-- captar clientes», y cobrarle por contacto o por resultado convertiría a calcular.ar en eso.
-- Detalle y fuentes: docs/decisiones/abogados.md.
--
-- Estados del pedido: nuevo (guardado, sin estudio) → enviado (le llegó al estudio) → aceptado (el
-- estudio tocó «Lo tomo» en el mail) → cobrado (llegó en un mes que el estudio tiene pago; si llegó
-- en los días de gracia queda «enviado» o «aceptado» hasta que renueve). descartado = lo pidió la
-- persona o venció sin estudio.
-- Re-ejecutable.

set lock_timeout = '5s';

create table if not exists public.ca_abogados_estudios (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 2 and 120),
  responsable text not null check (char_length(responsable) between 2 and 120),
  matricula text not null check (char_length(matricula) between 2 and 60),
  colegio text not null check (char_length(colegio) between 2 and 120),
  provincia text not null check (provincia ~ '^[a-z-]{3,40}$'),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  whatsapp text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  web text check (web is null or char_length(web) <= 200),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'activo', 'pausado', 'baja')),
  pagado_hasta timestamptz,
  precio_mensual integer check (precio_mensual is null or precio_mensual > 0),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  aviso_vencimiento timestamptz,
  terminos_version text not null,
  terminos_at timestamptz not null default now()
);

-- Un solo estudio por provincia: dos altas que pagan a la vez se ordenan acá y no en el código.
create unique index if not exists ca_abogados_estudios_uno_por_provincia
  on public.ca_abogados_estudios (provincia) where estado = 'activo';

create table if not exists public.ca_abogados_pedidos (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 2 and 80),
  whatsapp text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  provincia text not null check (provincia ~ '^[a-z-]{3,40}$'),
  tipo_caso text not null check (tipo_caso in ('despido-sin-causa', 'despido-con-causa', 'despido-indirecto', 'trabajo-no-registrado', 'liquidacion-impaga', 'accidente-o-enfermedad', 'otro')),
  monto numeric(16, 2) check (monto is null or (monto >= 0 and monto < 1e13)),
  calculadora text not null check (calculadora ~ '^/[a-z0-9/-]{1,80}$'),
  consentimiento_version text not null,
  consentimiento_at timestamptz not null default now(),
  vid uuid,
  estado text not null default 'nuevo' check (estado in ('nuevo', 'enviado', 'aceptado', 'cobrado', 'descartado')),
  estudio_id uuid references public.ca_abogados_estudios (id) on delete set null,
  enviado_at timestamptz,
  aceptado_at timestamptz,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);

create index if not exists ca_abogados_pedidos_pendientes on public.ca_abogados_pedidos (provincia, creado) where estado = 'nuevo';
create index if not exists ca_abogados_pedidos_estudio on public.ca_abogados_pedidos (estudio_id, creado);

alter table public.ca_abogados_estudios enable row level security;
alter table public.ca_abogados_estudios force row level security;
alter table public.ca_abogados_pedidos enable row level security;
alter table public.ca_abogados_pedidos force row level security;
revoke all on table public.ca_abogados_estudios from anon, authenticated;
revoke all on table public.ca_abogados_pedidos from anon, authenticated;
grant select, insert, update, delete on table public.ca_abogados_estudios to service_role;
grant select, insert, update, delete on table public.ca_abogados_pedidos to service_role;

-- Lo que la página pública muestra: qué provincias ya tienen estudio, sin datos de contacto.
create or replace function public.ca_abogados_provincias()
returns table (provincia text, nombre text, matricula text, colegio text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.provincia, e.nombre, e.matricula, e.colegio
  from public.ca_abogados_estudios e
  where e.estado = 'activo' and e.pagado_hasta > now() - interval '5 days';
$$;
revoke execute on function public.ca_abogados_provincias() from public, anon, authenticated;
grant execute on function public.ca_abogados_provincias() to service_role;

update public.ca_ingreso_fuentes
set nombre = 'Estudios laboralistas',
    detalle = 'Cuota fija mensual de un estudio por provincia que revisa los casos de despido',
    modelo = 'recurrente',
    falta = 'Que un estudio se dé de alta en calcular.ar/abogados (la invitación espera que Manuel apruebe el texto)',
    producto_re = '^lead-abogado$',
    actualizado = now()
where slug = 'lead-abogado';

-- Prueba para el estudio que todavía no conoce el sitio: cuántos pedidos dejó la gente por provincia
-- en los últimos 90 días. Sólo conteos, nunca datos de una persona.
create or replace function public.ca_abogados_demanda()
returns table (provincia text, pedidos bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.provincia, count(*) from public.ca_abogados_pedidos p
  where p.creado > now() - interval '90 days' and p.estado <> 'descartado'
  group by 1;
$$;
revoke execute on function public.ca_abogados_demanda() from public, anon, authenticated;
grant execute on function public.ca_abogados_demanda() to service_role;
