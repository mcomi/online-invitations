# Invitaciones digitales — Next.js

MVP de la "opción B" del análisis: un solo formulario, un link por evento,
sin diseñador de por medio.

## Desarrollo

```bash
npm install
npm run dev
```

- `/` — landing del producto.
- `/crear` — formulario para publicar una invitación nueva.
- `/e/<slug>` — la invitación pública (ej. `/e/regina-natalia`, el ejemplo original).

Sin ninguna variable de entorno configurada, las invitaciones se guardan como
archivos JSON en `data/invitations/` — funciona de inmediato, cero setup.

## Producción

Para poder crear invitaciones en un deploy de Vercel necesitas una base de
datos real (el sistema de archivos ahí es de solo lectura):

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Corre `supabase/schema.sql` en su SQL editor.
3. En Vercel, agrega las variables de entorno `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API de Supabase).

En cuanto esas dos variables existen, `lib/store.js` cambia automáticamente
de archivos JSON a Supabase — no hay que tocar código.

```bash
npm run build
npm run start
```

## Estructura

- `app/page.jsx` — landing (antes era la invitación fija de Regina y Natalia).
- `app/crear/page.jsx` — formulario de creación (client component).
- `app/api/invitations/route.js` — valida el formulario y guarda la invitación.
- `app/e/[slug]/page.jsx` — la página pública; muestra un aviso si ya venció.
- `components/InvitationView.jsx` — la plantilla visual, ahora parametrizada
  por los datos de cada invitación en vez de tener todo hardcodeado.
- `lib/invitation.js` — validación + reglas de negocio (slug único, vigencia).
- `lib/store.js` / `store.local.js` / `store.supabase.js` — capa de datos;
  el resto de la app solo conoce `store.js`.
- `data/invitations/regina-natalia.json` — la invitación de ejemplo original,
  ahora como dato en vez de código.

## Qué falta (siguientes pasos del roadmap)

Hecho en la Fase 0 (nov 2026, rama `fase-0`):

- **Premium cerrado**: el servidor fuerza `tier: 'free'` hasta que exista el
  cobro; el formulario ya no permite elegir Premium.
- **Abuso**: rate limit (10/hora por IP), límite de 100 KB por request,
  longitudes máximas en los campos y fotos solo `https://` o rutas locales.
- **Privacidad**: se quitó la política RLS de lectura pública; solo el
  servidor con la service role key accede a la tabla.
- **Compartir por WhatsApp**: cada invitación genera sus tags Open Graph
  (título, descripción e imagen de la primera foto).
- **Landing honesta**: sin cifras ni testimonios inventados y sin link a
  precios inexistentes.
- **Borrador real**: el formulario se guarda en localStorage y se recupera al
  volver; la fecha usa la zona horaria del navegador, no `-06:00` fijo.
- **SEO básico**: `sitemap.xml` y `robots.txt` generados por Next.js.

Pendiente:

- **Subida de fotos**: por ahora se pegan URLs de imágenes ya subidas a algún
  lado. Subir archivos directamente requeriría Supabase Storage o Cloudinary.
- **Baja real**: hoy la invitación vencida deja de *mostrarse* (chequeo de
  fecha en cada request), pero el registro sigue en la base. Borrarlo de
  verdad después de un tiempo es un Vercel Cron Job — no es necesario para
  el MVP, pero es fácil de agregar cuando haya tracción.
- **Subdominio real** (`slug.tuapp.com`): con el Platforms Starter Kit de
  Vercel, una vez que valga la pena la complejidad extra de DNS/SSL por
  cliente (ver el análisis de viabilidad).

## Pagos (Fase 1, rama `fase-1`)

El Premium es un pago único de $199 MXN por invitación (cambia con
`PREMIUM_PRICE_MXN`) cobrado con Mercado Pago Checkout Pro:

1. Al publicar una invitación, la pantalla de éxito ofrece "Pasar a Premium".
2. `POST /api/checkout` crea la preferencia y devuelve el link de pago.
3. Mercado Pago avisa a `POST /api/webhooks/mercadopago`; se verifica la
   firma con la clave secreta, se consulta el pago y solo si está aprobado
   la invitación pasa a premium (sin marca de agua, vigencia de 180 días).
4. El usuario vuelve a `/e/<slug>?pago=exito|pendiente|fallo` y ve un aviso.

Variables necesarias: `MERCADOPAGO_ACCESS_TOKEN`,
`MERCADOPAGO_WEBHOOK_SECRET` (ver `.env.example`). Sin ellas el checkout
responde 503 y todo sigue siendo gratis. Para probar sin cobrar de verdad,
usa las credenciales de prueba de Mercado Pago y su tarjeta de prueba.
