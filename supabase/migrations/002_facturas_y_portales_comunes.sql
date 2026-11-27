alter table public.tickets
  add column factura_uuid text,
  add column factura_xml_path text,
  add column factura_pdf_path text,
  add column factura_fecha date,
  add column factura_total numeric(12,2);

create index on public.tickets (perfil_id);

-- Portales que cualquier usuario confirmó; se comparten para que los demás no tengan que buscarlos.
create table public.portales_comunes (
  comercio_clave text primary key,
  portal_url text not null check (portal_url ~* '^https://'),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.portales_comunes enable row level security;
create policy "leer portales comunes" on public.portales_comunes for select to authenticated using (true);
create policy "agregar portales comunes" on public.portales_comunes for insert to authenticated with check (updated_by = (select auth.uid()));
create policy "actualizar portales comunes" on public.portales_comunes for update to authenticated using (true) with check (updated_by = (select auth.uid()));
