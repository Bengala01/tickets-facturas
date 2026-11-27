# Mis Tickets 🧾

App web para el celular (se instala como app) que fotografía tickets de compra, los lee con IA,
los clasifica y te deja facturarlos rápido con los datos de tu RFC.

## Qué hace

- **Cuentas separadas**: cada persona entra con correo y contraseña y solo ve sus tickets.
- **Varios RFC por persona**: RFC, razón social, régimen fiscal, CP, uso de CFDI y correo.
- **Escanear (gratis)**: abre la cámara y lee el ticket en el mismo celular (OCR con Tesseract): comercio, total, fecha, folio, sucursal, RFC y portal si viene impreso.
- **Leer con Claude (opcional, sin costo extra)**: si faltan datos, comparte la foto a tu app de Claude, copia la respuesta y la app llena los campos.
- **Categorías**: súper y comida, gasolina, restaurantes, tiendas, ropa, farmacia, servicios, otros.
- **Facturar**: abre el portal del comercio y muestra cada dato con botón de *copiar*. La app recuerda el portal de cada comercio.
- **Correo**: comparte la foto del ticket con todos los datos (o abre un correo prellenado).
- **Pendientes y plazos**: total por facturar y aviso de tickets por vencer según el plazo de cada comercio (directorio en `src/directorio.js`).
- **Portales compartidos**: cuando alguien corrige el portal de un comercio, los demás usuarios lo reciben.
- **Llenado automático (computadora)**: marcador "Llenar factura" que llena los campos del portal con los datos copiados.
- **Facturas**: sube XML/PDF; la app los liga a su ticket por total y RFC y lo marca como facturado.
- **Reporte Excel** del mes y **recordatorio** mensual en el calendario (.ics).

## Cómo está hecha

| Parte | Tecnología |
|---|---|
| App | React + Vite, PWA |
| Usuarios, datos y fotos | Supabase (Auth, Postgres con RLS, Storage) |
| Lectura de tickets | Tesseract.js en el celular; opcionalmente la app de Claude del usuario |
| Hosting | Vercel o Netlify (gratis) |

## Puesta en marcha

1. **Supabase**: crea un proyecto y ejecuta `supabase/migrations/001_init.sql` en el SQL Editor.
2. *(Opcional, de pago)* Lectura automática con la API de Claude: `supabase/functions/leer-ticket` está lista
   pero la app no la usa por ahora. Requiere el secreto `ANTHROPIC_API_KEY`.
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
