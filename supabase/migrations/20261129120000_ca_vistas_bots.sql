-- calcular.ar + calcularya.com · Bots fuera del panel. Re-ejecutable.
--
-- El 26/11/2026 entraron 3.072 vistas desde China en un día: todas de escritorio, sin referrer y sin
-- una sola interacción, repartidas por 128 ediciones. Ejecutan JS, así que el filtro de user-agent de
-- /api/e no las ve. Eran el 83 % del panel.
--
-- ca_separar_bots mueve a ca_vistas_bots lo que no es una persona. Se mueven (no se marcan) para que
-- todas las funciones que ya leen ca_vistas (resúmenes, panel, embudos, mercados) cuenten sólo
-- visitas reales sin tocar ninguna. Nada se borra: devolver una fila es un insert de vuelta.
--   · rafaga: un país en un día con 50 vistas o más, menos de 2 % con interacción y menos de 5 % con
--     referrer. Se mueven las vistas sin interacción de ese grupo; la que usó algo queda.
--   · sin_senal: abierta hace más de una hora y nunca cerrada, sin tiempo activo, sin scroll, sin
--     interacción ni referrer. El beacon de cierre sale aunque la persona se vaya enseguida.

set lock_timeout = '5s';

create table if not exists public.ca_vistas_bots (
  like public.ca_vistas including defaults including constraints,
  motivo text not null check (motivo in ('rafaga', 'sin_senal')),
  movida_at timestamptz not null default now(),
  primary key (id)
);
create index if not exists ca_vistas_bots_ts_brin on public.ca_vistas_bots using brin (ts);
alter table public.ca_vistas_bots enable row level security;
alter table public.ca_vistas_bots force row level security;
revoke all on table public.ca_vistas_bots from public, anon, authenticated;
grant select, insert, update, delete on table public.ca_vistas_bots to service_role;

create or replace function public.ca_separar_bots(p_desde timestamptz, p_hasta timestamptz)
returns jsonb
language plpgsql
set search_path = ''
set timezone = 'America/Argentina/Buenos_Aires'
as $$
declare
  v_rafaga integer := 0;
  v_sin integer := 0;
  v_min date;
  v_max date;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ca_separar_bots', 0));

  create temp table if not exists ca_bots_tmp (id uuid primary key, motivo text, dia date) on commit drop;
  truncate ca_bots_tmp;

  insert into ca_bots_tmp (id, motivo, dia)
  select v.id, 'rafaga', v.ts::date
  from public.ca_vistas v
  join (
    select g.pais, g.ts::date as dia
    from public.ca_vistas g
    where g.ts >= p_desde and g.ts < p_hasta and g.pais is not null
    group by g.pais, g.ts::date
    having count(*) >= 50
       and count(*) filter (where g.interacciones > 0 or g.uso_calc) < 0.02 * count(*)
       and count(*) filter (where g.ref_host is not null) < 0.05 * count(*)
  ) r on r.pais = v.pais and r.dia = v.ts::date
  where v.ts >= p_desde and v.ts < p_hasta
    and v.interacciones = 0 and not v.uso_calc and v.user_id is null;
  get diagnostics v_rafaga = row_count;

  insert into ca_bots_tmp (id, motivo, dia)
  select v.id, 'sin_senal', v.ts::date
  from public.ca_vistas v
  where v.ts >= p_desde and v.ts < least(p_hasta, now() - interval '1 hour')
    and v.cerrada_at is null and v.activo_ms = 0 and v.scroll_pct = 0 and v.interacciones = 0
    and not v.uso_calc and v.ref_host is null and v.user_id is null
  on conflict (id) do nothing;
  get diagnostics v_sin = row_count;

  insert into public.ca_vistas_bots
  select v.*, t.motivo, now()
  from public.ca_vistas v join ca_bots_tmp t on t.id = v.id
  on conflict (id) do nothing;
  delete from public.ca_vistas v using ca_bots_tmp t where t.id = v.id;

  -- Los días ya cerrados se vuelven a resumir sin los bots; hoy lo resume el mantenimiento al cerrar.
  select min(dia), max(dia) into v_min, v_max from ca_bots_tmp where dia < now()::date;
  if v_min is not null then
    perform public.ca_resumir(v_min, v_max);
    -- ca_resumir_mercado llega con 20261014120000: en una base sin esa migración no se llama.
    if to_regprocedure('public.ca_resumir_mercado(date, date)') is not null then
      execute 'select public.ca_resumir_mercado($1, $2)' using v_min, v_max;
    end if;
  end if;

  -- Misma retención que los crudos de ca_vistas (ca_mantenimiento, 400 días).
  delete from public.ca_vistas_bots where id in (
    select b.id from public.ca_vistas_bots b where b.ts < now() - interval '400 days' limit 50000
  );

  return jsonb_build_object('rafaga', v_rafaga, 'sin_senal', v_sin, 'resumidos_desde', v_min, 'resumidos_hasta', v_max);
end;
$$;

-- Lo que el panel muestra aparte: cuántas vistas de bots hubo en el rango y de qué país vino la mayoría.
create or replace function public.ca_panel_bots(p_desde timestamptz, p_hasta timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'vistas', count(*),
    'visitantes', count(distinct b.vid),
    'pais', (select x.pais from public.ca_vistas_bots x where x.ts >= p_desde and x.ts < p_hasta group by x.pais order by count(*) desc, x.pais limit 1),
    'deEsePais', (select count(*) from public.ca_vistas_bots x where x.ts >= p_desde and x.ts < p_hasta group by x.pais order by count(*) desc, x.pais limit 1)
  )
  from public.ca_vistas_bots b
  where b.ts >= p_desde and b.ts < p_hasta;
$$;

revoke execute on function public.ca_separar_bots(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.ca_separar_bots(timestamptz, timestamptz) to service_role;
revoke execute on function public.ca_panel_bots(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.ca_panel_bots(timestamptz, timestamptz) to service_role;
