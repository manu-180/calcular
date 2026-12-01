-- calcular.ar · De dónde llega la plata. Lo leen dos pantallas: «Ingresos» del Centro de Comando
-- (libre_albedrio/dashboard) y la sección de ingresos del panel de calcular.ar. Las dos llaman a
-- ca_panel_ingresos y no recalculan nada: el desglose vive acá una sola vez.
--
-- ca_ingreso_fuentes es el catálogo de fuentes (los `source` del contrato de revenue_events), con su
-- nombre para una persona, qué falta para prenderla y cómo se reconoce su embudo en ca_eventos:
--   vio   = visitantes con vista_oferta cuyo producto cumple producto_re
--   tocó  = visitantes con cta_compra cuyo producto cumple producto_re (afiliados: afiliado_clic con props.socio)
--   pagó  = ventas en revenue_events de esa fuente
-- Una fuente nueva que asienta plata sin estar en el catálogo aparece igual, con su slug.
--
-- Las ventas sueltas de siempre las asienta el webhook de MP como project_slug 'planillas-ar' y
-- source 'mercadopago' (src/lib/mp-webhook.ts): cuentan como `planilla`.
--
-- Lo recurrente se reconoce por el id de la suscripción en note: la forma canónica es `[sub:<id>]`.
-- Activa = cobró en los últimos 35 días. Baja = cobró entre 35 y 70 días atrás y nunca más.
-- Re-ejecutable.

set lock_timeout = '5s';

create table if not exists public.ca_ingreso_fuentes (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  nombre text not null,
  detalle text not null,
  modelo text not null default 'unica' check (modelo in ('unica', 'recurrente', 'por_vista')),
  estado text not null default 'construyendo' check (estado in ('activa', 'construyendo', 'espera_alta')),
  falta text,
  producto_re text,
  socio text,
  orden integer not null default 100,
  actualizado timestamptz not null default now()
);

alter table public.ca_ingreso_fuentes enable row level security;
alter table public.ca_ingreso_fuentes force row level security;
revoke all on table public.ca_ingreso_fuentes from anon, authenticated;
grant select, insert, update, delete on table public.ca_ingreso_fuentes to service_role;

insert into public.ca_ingreso_fuentes (slug, nombre, detalle, modelo, estado, falta, producto_re, socio, orden) values
  ('planilla', 'Planillas sueltas', 'Planillas e informes que se pagan una vez', 'unica', 'activa', null, '^(planilla|informe)-', null, 10),
  ('suscripcion-planilla', 'Suscripción a la planilla', 'Abono mensual con la planilla siempre al día', 'recurrente', 'construyendo', 'Se está construyendo', '^suscripcion-planilla$', null, 20),
  ('liquidador-casas', 'Liquidador de casas particulares', 'Sueldo, recibo y aportes de la empleada, mes a mes', 'recurrente', 'construyendo', 'Se está construyendo', '^liquidador-casas$', null, 30),
  ('bump-checkout', 'Pack del empleador', 'Lo que se suma al carrito antes de pagar', 'unica', 'construyendo', 'Se está construyendo', '^bump-checkout$', null, 40),
  ('lead-abogado', 'Contactos para abogados', 'Consultas laborales que se pasan a estudios', 'unica', 'construyendo', 'Se está construyendo', '^lead-abogado$', null, 50),
  ('licencia-contadores', 'Licencia para contadores', 'Acceso con API para estudios contables', 'recurrente', 'construyendo', 'Se está construyendo', '^licencia-contadores$', null, 60),
  ('afiliado-wise', 'Wise', 'Comisión por cuentas abiertas desde «Tu sueldo en el mundo»', 'unica', 'espera_alta', 'Que Manuel se dé de alta como afiliado de Wise', '^afiliado-wise$', 'wise', 70),
  ('afiliado-deel', 'Deel', 'Comisión por empresas que llegan desde «Tu sueldo en el mundo»', 'unica', 'espera_alta', 'Que Manuel se dé de alta como afiliado de Deel', '^afiliado-deel$', 'deel', 80),
  ('adsense', 'Publicidad de Google', 'Anuncios de AdSense en las calculadoras', 'por_vista', 'espera_alta', 'Que Manuel abra la cuenta de AdSense y Google la apruebe', null, null, 90)
on conflict (slug) do nothing;

create or replace function public.ca_panel_ingresos(p_mes date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'America/Argentina/Buenos_Aires'
as $$
declare
  v_ahora timestamptz := now();
  v_ini timestamptz;
  v_fin timestamptz;
  v_corte timestamptz;
  v_ini_ant timestamptz;
  v_corte_ant timestamptz;
  v_out jsonb;
begin
  v_ini := date_trunc('month', coalesce(p_mes, (v_ahora at time zone 'America/Argentina/Buenos_Aires')::date)::timestamp)::timestamptz;
  v_fin := v_ini + interval '1 month';
  v_corte := least(v_ahora, v_fin);
  if v_corte <= v_ini then
    raise exception 'ca_panel_ingresos: el mes % todavía no empezó', p_mes using errcode = '22023';
  end if;
  v_ini_ant := v_ini - interval '1 month';
  v_corte_ant := least(v_ini, v_ini_ant + (v_corte - v_ini));

  with
  rev as materialized (
    select r.ts, r.amount::numeric as monto, upper(r.currency) as moneda,
           case when r.source is null or r.source = 'mercadopago' then 'planilla' else r.source end as fuente,
           coalesce(
             substring(r.note from '\[sub:([^\]\s]+)\]'),
             substring(r.note from '(?:preapproval|suscripci[oó]n|subscription)[ :=#_-]*([A-Za-z0-9-]{6,})')
           ) as sub
    from public.revenue_events r
    where r.project_slug in ('calcular-ar', 'planillas-ar')
  ),
  catalogo as (
    select f.slug, f.nombre, f.detalle, f.modelo, f.estado, f.falta, f.producto_re, f.socio, f.orden
    from public.ca_ingreso_fuentes f
    union all
    select x.fuente, x.fuente, '', 'unica', 'activa', null, null, null, 1000
    from (select distinct fuente from rev) x
    where not exists (select 1 from public.ca_ingreso_fuentes f where f.slug = x.fuente)
  ),
  ev as materialized (
    select e.tipo, e.vid, e.producto, e.props ->> 'socio' as socio
    from public.ca_eventos e
    where e.tipo in ('vista_oferta', 'cta_compra', 'afiliado_clic')
      and e.ts >= v_ini and e.ts < v_corte
      and coalesce(e.sitio, 'ar') = 'ar'
  ),
  embudo as (
    select c.slug,
           (select count(distinct ev.vid) from ev where ev.tipo = 'vista_oferta' and c.producto_re is not null and ev.producto ~ c.producto_re) as vio,
           (select count(distinct ev.vid) from ev
             where (ev.tipo = 'cta_compra' and c.producto_re is not null and ev.producto ~ c.producto_re)
                or (ev.tipo = 'afiliado_clic' and c.socio is not null and ev.socio = c.socio)) as toco
    from catalogo c
  ),
  plata as (
    select c.slug,
           coalesce(sum(r.monto) filter (where r.moneda = 'ARS' and r.ts >= v_ini and r.ts < v_corte), 0) as ars,
           coalesce(sum(r.monto) filter (where r.moneda <> 'ARS' and r.ts >= v_ini and r.ts < v_corte), 0) as usd,
           count(*) filter (where r.monto > 0 and r.ts >= v_ini and r.ts < v_corte) as ventas,
           count(*) filter (where r.monto < 0 and r.ts >= v_ini and r.ts < v_corte) as devoluciones,
           coalesce(sum(r.monto) filter (where r.moneda = 'ARS' and r.ts >= v_ini_ant and r.ts < v_corte_ant), 0) as ars_ant,
           coalesce(sum(r.monto) filter (where r.moneda <> 'ARS' and r.ts >= v_ini_ant and r.ts < v_corte_ant), 0) as usd_ant,
           count(*) filter (where r.monto > 0 and r.ts >= v_ini_ant and r.ts < v_corte_ant) as ventas_ant,
           coalesce(sum(r.monto) filter (where r.moneda = 'ARS' and r.ts >= v_ini_ant and r.ts < v_ini), 0) as ars_ant_total,
           max(r.ts) filter (where r.monto > 0) as ultima,
           bool_or(r.ts >= v_ahora - interval '120 days' and r.monto > 0) as reciente
    from catalogo c
    left join rev r on r.fuente = c.slug and r.ts < v_corte
    group by c.slug
  ),
  subs as (
    select r.fuente, r.sub, min(r.ts) as primera, max(r.ts) as ultima,
           (array_agg(r.monto order by r.ts desc))[1] as monto, (array_agg(r.moneda order by r.ts desc))[1] as moneda
    from rev r
    where r.monto > 0 and r.ts < v_corte and r.sub is not null
    group by r.fuente, r.sub
  ),
  recurrente as (
    select s.fuente,
           count(*) filter (where s.ultima > v_corte - interval '35 days') as activos,
           count(*) filter (where s.primera >= v_ini) as altas,
           count(*) filter (where s.ultima <= v_corte - interval '35 days' and s.ultima > v_corte - interval '70 days') as bajas,
           coalesce(sum(s.monto) filter (where s.ultima > v_corte - interval '35 days' and s.moneda = 'ARS'), 0) as mrr_ars,
           coalesce(sum(s.monto) filter (where s.ultima > v_corte - interval '35 days' and s.moneda <> 'ARS'), 0) as mrr_usd
    from subs s
    group by s.fuente
  ),
  dias as (
    select g::date as dia from generate_series(v_ini_ant, v_corte - interval '1 microsecond', interval '1 day') g
  ),
  serie as (
    select d.dia, coalesce(sum(r.monto) filter (where r.moneda = 'ARS'), 0) as ars
    from dias d
    left join rev r on (r.ts at time zone 'America/Argentina/Buenos_Aires')::date = d.dia
    group by d.dia
  ),
  meses as (
    select to_char(date_trunc('month', r.ts), 'YYYY-MM') as mes, r.fuente, sum(r.monto) as ars
    from rev r
    where r.moneda = 'ARS' and r.ts >= v_ini - interval '5 months' and r.ts < v_corte
    group by 1, 2
  )
  select jsonb_build_object(
    'generado', v_ahora,
    'mes', to_char(v_ini, 'YYYY-MM'),
    'desde', v_ini,
    'corte', v_corte,
    'desdeAnterior', v_ini_ant,
    'corteAnterior', v_corte_ant,
    'cerrado', v_corte >= v_fin,
    'fuentes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', c.slug,
        'nombre', c.nombre,
        'detalle', c.detalle,
        'modelo', c.modelo,
        'estado', case when c.estado = 'activa' or p.reciente or e.vio > 0 or e.toco > 0 or p.ventas > 0 then 'activa' else c.estado end,
        'falta', c.falta,
        'conEmbudo', c.producto_re is not null or c.socio is not null,
        'ars', p.ars, 'usd', p.usd, 'ventas', p.ventas, 'devoluciones', p.devoluciones,
        'arsAnterior', p.ars_ant, 'usdAnterior', p.usd_ant, 'ventasAnterior', p.ventas_ant,
        'arsMesAnterior', p.ars_ant_total,
        'ultimaVenta', p.ultima,
        'vio', e.vio, 'toco', e.toco,
        'recurrente', case when rc.fuente is null then null else jsonb_build_object(
          'activos', rc.activos, 'altas', rc.altas, 'bajas', rc.bajas, 'mrrArs', rc.mrr_ars, 'mrrUsd', rc.mrr_usd) end
      ) order by c.orden, c.slug)
      from catalogo c
      join plata p on p.slug = c.slug
      join embudo e on e.slug = c.slug
      left join recurrente rc on rc.fuente = c.slug
    ), '[]'::jsonb),
    'serie', coalesce((select jsonb_agg(jsonb_build_object('dia', s.dia, 'ars', s.ars) order by s.dia) from serie s), '[]'::jsonb),
    'meses', coalesce((select jsonb_agg(jsonb_build_object('mes', m.mes, 'fuente', m.fuente, 'ars', m.ars) order by m.mes, m.fuente) from meses m), '[]'::jsonb)
  ) into v_out;

  return v_out;
end;
$$;

revoke all on function public.ca_panel_ingresos(date) from public, anon, authenticated;
grant execute on function public.ca_panel_ingresos(date) to service_role;
