-- Ejecuta esto en el SQL editor de tu proyecto de Supabase.
-- Corresponde a lib/store.supabase.js.

create table if not exists invitations (
  slug text primary key,
  tier text not null default 'free' check (tier in ('free', 'premium')),
  template text not null default 'acuarela' check (template in ('acuarela', 'clasico', 'minimal')),
  event_type text not null,
  names text not null,
  event_date timestamptz not null,
  city text not null,
  welcome text not null,
  church jsonb not null,
  reception jsonb not null,
  dress_code text,
  gift_registry text,
  rsvp_phone text not null,
  rsvp_message text,
  photos jsonb not null default '[]',
  final_message text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists invitations_expires_at_idx on invitations (expires_at);

-- La app solo lee/escribe con la service role key desde el servidor
-- (nunca desde el navegador), así que no hay ninguna política que permita
-- leer la tabla desde el cliente: RLS queda activado y sin políticas, es
-- decir, denegado por defecto. La política pública de lectura que había
-- antes exponía todos los registros —incluidos los teléfonos de RSVP— a
-- cualquiera con la anon key.
alter table invitations enable row level security;
