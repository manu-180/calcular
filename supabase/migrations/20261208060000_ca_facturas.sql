set lock_timeout = '5s';

alter table public.ca_estudios
  add column if not exists factura_doc text check (factura_doc is null or factura_doc ~ '^[0-9]{7,11}$'),
  add column if not exists factura_nombre text check (char_length(factura_nombre) <= 150),
  add column if not exists factura_condicion text check (factura_condicion in ('monotributo', 'responsable_inscripto', 'consumidor_final', 'exento')),
  add column if not exists factura_domicilio text check (char_length(factura_domicilio) <= 300);

-- Sin cascade: borrar la cuenta no puede llevarse puesto un cobro que todavía no se facturó.
create table if not exists public.ca_facturas (
  referencia text primary key,
  estudio_id uuid references public.ca_estudios (id) on delete set null,
  importe numeric(12, 2) not null check (importe > 0),
  pagado_at timestamptz not null,
  concepto text not null,
  datos_pedidos_at timestamptz,
  enviada_at timestamptz,
  creada timestamptz not null default now()
);
create index if not exists ca_facturas_estudio on public.ca_facturas (estudio_id);

alter table public.ca_facturas enable row level security;
alter table public.ca_facturas force row level security;
revoke all on table public.ca_facturas from anon, authenticated;
grant select, insert, update, delete on table public.ca_facturas to service_role;
