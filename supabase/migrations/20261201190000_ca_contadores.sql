-- calcular.ar · Plan para contadores y API de escalas.
--
-- Todo se lee y se escribe desde el servidor con la service role, después de validar la sesión con
-- getUser(): anon y authenticated no tocan ninguna de estas tablas ni funciones. Así la columna
-- `hash` de las claves nunca llega a un cliente, aunque una política quede mal escrita.
--
-- La clave de API se guarda sólo como sha256 (hex) de la clave completa; el texto plano se muestra una
-- vez al crearla. `prefijo` (los primeros 12 caracteres) es lo único que se vuelve a mostrar.
-- Re-ejecutable.

set lock_timeout = '5s';

create table if not exists public.ca_estudios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null,
  nombre text,
  plan text not null default 'gratis' check (plan in ('gratis', 'inicial', 'estudio', 'pro')),
  plan_pedido text check (plan_pedido in ('inicial', 'estudio', 'pro')),
  estado text not null default 'gratis' check (estado in ('gratis', 'pendiente', 'activa', 'pausada', 'cancelada')),
  mp_preapproval_id text unique,
  pagado_hasta timestamptz,
  avisos boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create table if not exists public.ca_estudio_clientes (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.ca_estudios (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 120),
  cuit text check (cuit is null or cuit ~ '^[0-9]{11}$'),
  convenio text not null check (convenio in ('comercio', 'uocra', 'uocra-577', 'camioneros', 'casas-particulares', 'otro')),
  empleados integer check (empleados is null or empleados between 0 and 100000),
  borrado_at timestamptz,
  creado timestamptz not null default now()
);
create index if not exists ca_estudio_clientes_estudio on public.ca_estudio_clientes (estudio_id) where borrado_at is null;

create table if not exists public.ca_api_claves (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.ca_estudios (id) on delete cascade,
  nombre text not null default 'Clave' check (char_length(nombre) between 1 and 60),
  prefijo text not null,
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  creada timestamptz not null default now(),
  ultimo_uso timestamptz,
  revocada_at timestamptz
);
create index if not exists ca_api_claves_estudio on public.ca_api_claves (estudio_id);

create table if not exists public.ca_api_uso (
  estudio_id uuid not null references public.ca_estudios (id) on delete cascade,
  mes date not null,
  pedidos integer not null default 0,
  primary key (estudio_id, mes)
);

-- Último mes cargado por convenio: el cron compara contra esto para mandar el aviso de paritaria una sola vez.
create table if not exists public.ca_contadores_escalas (
  convenio text primary key,
  ultimo_mes text not null,
  avisado timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['ca_estudios', 'ca_estudio_clientes', 'ca_api_claves', 'ca_api_uso', 'ca_contadores_escalas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;

-- Sin security definer: la llama sólo service_role, que ya lee y escribe estas tablas.
-- Valida la clave, aplica el tope del mes y cuenta el pedido en una sola transacción. Pasado el tope no
-- escribe más (bajo un abuso, cada pedido extra no genera otra versión de la fila).
create or replace function public.ca_api_consumir(p_hash text, p_tope_gratis integer, p_tope_inicial integer, p_tope_estudio integer, p_tope_pro integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_clave record;
  v_plan text;
  v_tope integer;
  v_mes date := date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_n integer;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'motivo', 'clave');
  end if;
  select c.id, c.estudio_id, e.plan, e.estado, e.pagado_hasta
    into v_clave
    from public.ca_api_claves c
    join public.ca_estudios e on e.id = c.estudio_id
   where c.hash = p_hash and c.revocada_at is null;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'clave');
  end if;
  v_plan := case
    when v_clave.pagado_hasta is not null and v_clave.pagado_hasta > now() then v_clave.plan
    else 'gratis' end;
  v_tope := case v_plan when 'pro' then p_tope_pro when 'estudio' then p_tope_estudio when 'inicial' then p_tope_inicial else p_tope_gratis end;
  insert into public.ca_api_uso as u (estudio_id, mes, pedidos) values (v_clave.estudio_id, v_mes, 1)
  on conflict (estudio_id, mes) do update set pedidos = u.pedidos + 1 where u.pedidos < v_tope
  returning u.pedidos into v_n;
  if v_n is null then
    return jsonb_build_object('ok', false, 'motivo', 'tope', 'plan', v_plan, 'tope', v_tope, 'usados', v_tope);
  end if;
  update public.ca_api_claves set ultimo_uso = now()
   where id = v_clave.id and (ultimo_uso is null or ultimo_uso < now() - interval '5 minutes');
  return jsonb_build_object('ok', true, 'plan', v_plan, 'tope', v_tope, 'usados', v_n);
end;
$$;

revoke execute on function public.ca_api_consumir(text, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.ca_api_consumir(text, integer, integer, integer, integer) to service_role;

update public.ca_ingreso_fuentes
   set detalle = 'Plan mensual para estudios: escalas, planillas, clientes y API',
       actualizado = now()
 where slug = 'licencia-contadores';
