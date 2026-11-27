-- Esquema inicial: perfiles fiscales, tickets, portales aprendidos y fotos.
-- Cada usuario solo ve y edita sus propios datos (RLS).

create table public.perfiles_fiscales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  alias text not null,                       -- p. ej. "Mariana personal"
  rfc text not null check (char_length(rfc) between 12 and 13),
  razon_social text not null,
  regimen_fiscal text not null,              -- clave SAT, p. ej. 612
  codigo_postal text not null check (codigo_postal ~ '^[0-9]{5}$'),
  uso_cfdi text not null default 'G03',      -- clave SAT, p. ej. G03 Gastos en general
  correo text not null,
  predeterminado boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.perfiles_fiscales (user_id);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  perfil_id uuid references public.perfiles_fiscales(id) on delete set null,
  comercio text,
  rfc_emisor text,
  sucursal text,
  categoria text not null default 'otros'
    check (categoria in ('supermercado','gasolina','restaurantes','tiendas','ropa','farmacia','servicios','otros')),
  total numeric(12,2),
  fecha date,
  folio text,
  datos_facturacion jsonb not null default '{}'::jsonb,  -- otros campos que pide el portal
  portal_url text,
  foto_path text,
  estado text not null default 'pendiente' check (estado in ('pendiente','facturado','descartado')),
  notas text,
  created_at timestamptz not null default now()
);
create index on public.tickets (user_id, created_at desc);

-- Portales que el usuario corrigió o confirmó para cada comercio, para reutilizarlos.
create table public.portales_usuario (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  comercio_clave text not null,              -- nombre del comercio normalizado en minúsculas
  portal_url text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, comercio_clave)
);

alter table public.perfiles_fiscales enable row level security;
alter table public.tickets enable row level security;
alter table public.portales_usuario enable row level security;

create policy "propios perfiles" on public.perfiles_fiscales
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "propios tickets" on public.tickets
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "propios portales" on public.portales_usuario
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Fotos de tickets: bucket privado, cada usuario en su carpeta <user_id>/...
insert into storage.buckets (id, name, public) values ('tickets', 'tickets', false)
on conflict (id) do nothing;

create policy "fotos propias leer" on storage.objects for select to authenticated
  using (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos propias subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos propias borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text);
