# Mis Tickets 🧾

App web para el celular (se instala como app) que fotografía tickets de compra, los lee con IA,
los clasifica y te deja facturarlos rápido con los datos de tu RFC.

## Qué hace

- **Cuentas separadas**: cada persona entra con su correo (código de 6 dígitos, sin contraseña) y solo ve sus tickets.
- **Varios RFC por persona**: RFC, razón social, régimen fiscal, CP, uso de CFDI y correo.
- **Escanear**: abre la cámara, la IA lee comercio, total, fecha, folio, sucursal, códigos de facturación y la URL del portal si viene impresa.
- **Categorías**: súper y comida, gasolina, restaurantes, tiendas, ropa, farmacia, servicios, otros.
- **Facturar**: abre el portal del comercio y muestra cada dato con botón de *copiar*. La app recuerda el portal de cada comercio.
- **Correo**: comparte la foto del ticket con todos los datos (o abre un correo prellenado).
- **Pendientes**: total por facturar y aviso de tickets que vencen a fin de mes.

## Cómo está hecha

| Parte | Tecnología |
|---|---|
| App | React + Vite, PWA |
| Usuarios, datos y fotos | Supabase (Auth, Postgres con RLS, Storage) |
| Lectura de tickets | Edge Function `leer-ticket` → API de Claude |
| Hosting | Vercel o Netlify (gratis) |

## Puesta en marcha

1. **Supabase**: crea un proyecto y ejecuta `supabase/migrations/001_init.sql` en el SQL Editor.
2. **Clave de IA**: en Supabase → Edge Functions → Secrets agrega `ANTHROPIC_API_KEY`
   (se obtiene en https://console.anthropic.com → API Keys).
3. **Función**: `supabase functions deploy leer-ticket` (o pega `supabase/functions/leer-ticket/index.ts` en el editor de funciones del panel).
4. **Correo de acceso**: en Supabase → Authentication → Email Templates → *Magic Link*, agrega `{{ .Token }}` para que llegue el código de 6 dígitos.
   En Authentication → URL Configuration pon la URL donde publiques la app.
5. **App**: copia `.env.example` a `.env` con la URL y la clave pública (anon) de tu proyecto, y:

   ```bash
   npm install
   npm run dev      # para probar
   npm run build    # para publicar (carpeta dist/)
   ```

6. **Publicar**: importa el repositorio en Vercel, agrega las dos variables `VITE_…` y listo.
   En el celular abre la URL y elige *Agregar a pantalla de inicio*.

## Próximos pasos posibles

- Guardar el PDF y XML de la factura que llega al correo y ligarla al ticket.
- Exportar a Excel los tickets del mes para contabilidad.
- Llenado automático en los portales más usados.
