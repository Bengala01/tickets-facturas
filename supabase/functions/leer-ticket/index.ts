// Edge Function: recibe la foto de un ticket (base64) y devuelve sus datos en JSON.
// Requiere el secreto ANTHROPIC_API_KEY en el proyecto de Supabase.
// Supabase verifica el JWT del usuario antes de ejecutar esta función (verify_jwt por defecto).
import Anthropic from "npm:@anthropic-ai/sdk";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";
import { z } from "npm:zod";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const Ticket = z.object({
  es_ticket: z.boolean().describe("false si la imagen no es un ticket o recibo de compra"),
  comercio: z.string().describe("Nombre comercial, p. ej. OXXO, Walmart, Pemex, Starbucks"),
  razon_social_emisor: z.string().nullable(),
  rfc_emisor: z.string().nullable(),
  sucursal: z.string().nullable().describe("Sucursal, tienda o número de estación"),
  categoria: z.enum(["supermercado", "gasolina", "restaurantes", "tiendas", "ropa", "farmacia", "servicios", "otros"]),
  total: z.number().nullable(),
  fecha: z.string().nullable().describe("Fecha de compra en formato AAAA-MM-DD"),
  folio: z.string().nullable().describe("Folio, número de ticket, transacción o referencia principal para facturar"),
  url_facturacion: z.string().nullable().describe("URL del portal de facturación impresa en el ticket, si aparece"),
  fecha_limite_facturacion: z.string().nullable().describe("Fecha límite para facturar si el ticket la indica, AAAA-MM-DD"),
  datos_facturacion: z.array(z.object({ campo: z.string(), valor: z.string() }))
    .describe("Otros datos que suelen pedir los portales: no. de tienda, caja, código de facturación, TR, ID de venta, forma de pago, etc."),
});

const SYSTEM = `Lees fotos de tickets de compra de México para facturarlos (CFDI).
Extrae los datos tal como aparecen; no inventes valores: usa null si no se ve.
Categorías: supermercado (súper, abarrotes, tiendas de conveniencia con comida), gasolina,
restaurantes (comida preparada, cafeterías), tiendas (departamentales, ferretería, electrónica),
ropa (ropa y calzado), farmacia, servicios (estacionamiento, casetas, telefonía), otros.
Copia los códigos de facturación exactamente, respetando mayúsculas, guiones y ceros.`;

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  try {
    const { imagen_base64, media_type } = await req.json();
    if (!imagen_base64 || !["image/jpeg", "image/png", "image/webp"].includes(media_type)) {
      return json({ error: "Falta la imagen o el formato no es válido" }, 400);
    }

    const response = await anthropic.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: "low", format: zodOutputFormat(Ticket) },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type, data: imagen_base64 } },
          { type: "text", text: "Extrae los datos de este ticket." },
        ],
      }],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return json({ error: "No se pudo leer el ticket. Intenta con otra foto." }, 422);
    }
    return json({ ticket: response.parsed_output });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "Demasiadas solicitudes, intenta en un momento." }, 429);
    if (err instanceof Anthropic.APIError) return json({ error: `Error del servicio de IA (${err.status})` }, 502);
    console.error(err);
    return json({ error: "Error inesperado al leer el ticket" }, 500);
  }
});
