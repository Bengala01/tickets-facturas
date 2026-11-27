// Lectura de tickets sin costo:
// 1) OCR en el propio celular (Tesseract) + reglas para sacar total, fecha, RFC, folio, etc.
// 2) Opcional: compartir la foto a la app de Claude del usuario (su propia suscripción)
//    y pegar aquí la respuesta para llenar los datos con más precisión.

const PALABRAS = {
  gasolina: ["gasolin", "pemex", "magna", "premium", "diesel", "litros", " lts", "combustible", "g500", "bp ", "shell", "mobil", "oxxo gas", "arco", "hidrosina", "petro"],
  restaurantes: ["restaurant", "propina", "mesero", "mesa ", "comensal", "starbucks", "cafe", "café", "vips", "sanborns", "toks", "burger", "pizza", "taco", "sushi", "kfc", "mcdonald", "domino", "italianni", "wings"],
  supermercado: ["walmart", "soriana", "chedraui", "bodega aurrera", "aurrera", "la comer", "heb", "h-e-b", "costco", "sams", "sam's", "superama", "city market", "oxxo", "7-eleven", "7 eleven", "circle k", "abarrote", "super"],
  farmacia: ["farmacia", "farmacias", "benavides", "guadalajara", "similares", "san pablo", "del ahorro", "yza"],
  ropa: ["zara", "bershka", "pull&bear", "h&m", "c&a", "suburbia", "cuidado con el perro", "shasa", "nike", "adidas", "puma", "flexi", "price shoes", "andrea", "calzado", "ropa"],
  tiendas: ["liverpool", "palacio de hierro", "sears", "coppel", "elektra", "home depot", "office depot", "officemax", "best buy", "steren", "ferreter", "truper", "amazon", "mercado libre"],
  servicios: ["estacionamiento", "parking", "caseta", "peaje", "telcel", "at&t", "izzi", "totalplay", "cfe", "telmex", "uber", "didi"],
};

export function categorizar(texto) {
  const t = " " + (texto || "").toLowerCase() + " ";
  for (const [cat, palabras] of Object.entries(PALABRAS)) {
    if (palabras.some((p) => t.includes(p))) return cat;
  }
  return "otros";
}

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const pad = (n) => String(n).padStart(2, "0");

function buscarFecha(t) {
  let m = t.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = t.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);
  if (m) {
    const a = m[3].length === 2 ? "20" + m[3] : m[3];
    if (+m[2] <= 12) return `${a}-${pad(m[2])}-${pad(m[1])}`;
  }
  m = t.toLowerCase().match(/\b(\d{1,2})[\s/-]*(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*[\s/-]*(20\d{2}|\d{2})\b/);
  if (m) {
    const a = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${a}-${pad(MESES[m[2]])}-${pad(m[1])}`;
  }
  return "";
}

const aNumero = (s) => Number(s.replace(/[\s$]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."));

function buscarTotal(lineas) {
  // Prioriza la línea "TOTAL" (no "SUBTOTAL"); si no, el importe más alto.
  for (const l of lineas) {
    if (/\btotal\b/i.test(l) && !/sub\s*-?total|total\s+de\s+art|iva/i.test(l)) {
      const m = l.match(/\$?\s*(\d{1,3}(?:[,\s]\d{3})*(?:[.,]\d{2})|\d+[.,]\d{2})/g);
      if (m) return aNumero(m[m.length - 1]);
    }
  }
  const todos = lineas.join(" ").match(/\$\s*\d{1,3}(?:,\d{3})*\.\d{2}/g) || [];
  const nums = todos.map(aNumero).filter((n) => !isNaN(n));
  return nums.length ? Math.max(...nums) : "";
}

export function parsearTexto(texto) {
  const lineas = texto.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const plano = lineas.join("\n");
  const rfc = (plano.toUpperCase().match(/\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b/) || [""])[0];
  const url = (plano.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|net|org)(?:\.mx)?(?:\/[^\s]*)?/i) || [""])[0];
  const urlFact = /factur/i.test(plano) ? url : "";
  const folio = (plano.match(/(?:folio|ticket|tiquet|transacci[oó]n|trans|no\.?\s*de\s*venta|id\s*venta|referencia|tr)\s*[:#.]?\s*([A-Z0-9-]{4,})/i) || [])[1] || "";
  const sucursal = (plano.match(/(?:sucursal|tienda|estaci[oó]n|est\.)\s*[:#.]?\s*([^\n]{2,40})/i) || [])[1] || "";

  const datos = {};
  const codigo = plano.match(/(?:c[oó]digo\s*(?:de)?\s*facturaci[oó]n|clave\s*(?:de)?\s*facturaci[oó]n|web\s*id)\s*[:#.]?\s*([A-Z0-9-]{4,})/i);
  if (codigo) datos["Código de facturación"] = codigo[1];
  const caja = plano.match(/\bcaja\s*[:#.]?\s*(\d{1,4})/i);
  if (caja) datos["Caja"] = caja[1];

  // El nombre del comercio suele estar en las primeras líneas con letras.
  const comercio = lineas.slice(0, 5).find((l) => /[A-Za-zÁÉÍÓÚÑ]{3,}/.test(l) && !/rfc|r\.f\.c|regimen|c\.p\.|calle|av\.|col\./i.test(l)) || "";

  // Si el nombre salió ilegible, usa el dominio de su página (p. ej. bodegasalianza.com).
  let nombre = comercio.replace(/[^\wÁÉÍÓÚÑáéíóúñ&.,' -]/g, "").trim().slice(0, 60);
  const dominio = (url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[./]/)[0] || "");
  if (dominio && !/[A-Za-zÁÉÍÓÚÑ]{4,}/.test(nombre)) nombre = dominio.charAt(0).toUpperCase() + dominio.slice(1);

  return {
    comercio: nombre,
    rfc_emisor: rfc,
    sucursal: sucursal.trim(),
    categoria: categorizar(plano),
    total: buscarTotal(lineas),
    fecha: buscarFecha(plano),
    folio,
    portal_url: urlFact,
    datos_facturacion: datos,
  };
}

export async function ocrLocal(blob, onProgreso) {
  const { default: Tesseract } = await import("tesseract.js");
  const { data } = await Tesseract.recognize(blob, "spa", {
    logger: (m) => m.status === "recognizing text" && onProgreso?.(Math.round(m.progress * 100)),
  });
  return data.text;
}

export const PROMPT_CLAUDE = `Lee este ticket de compra de México para facturarlo. Responde SOLO con este JSON (usa null si un dato no se ve, no inventes):
{"comercio":"","rfc_emisor":null,"sucursal":null,"categoria":"supermercado|gasolina|restaurantes|tiendas|ropa|farmacia|servicios|otros","total":0,"fecha":"AAAA-MM-DD","folio":null,"url_facturacion":null,"datos_facturacion":{"campo":"valor"}}
En datos_facturacion pon lo que suelen pedir los portales (no. de tienda, caja, código de facturación, TR, ID de venta). Copia los códigos exactos.`;

export function parsearRespuestaClaude(texto) {
  const m = texto.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("No encontré los datos. Copia toda la respuesta de Claude.");
  const x = JSON.parse(m[0]);
  const cats = ["supermercado", "gasolina", "restaurantes", "tiendas", "ropa", "farmacia", "servicios", "otros"];
  const datos = {};
  for (const [k, v] of Object.entries(x.datos_facturacion || {})) if (v != null && v !== "") datos[k] = String(v);
  return {
    comercio: x.comercio ?? "",
    rfc_emisor: x.rfc_emisor ?? "",
    sucursal: x.sucursal ?? "",
    categoria: cats.includes(x.categoria) ? x.categoria : categorizar(x.comercio),
    total: x.total ?? "",
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || "") ? x.fecha : "",
    folio: x.folio ?? "",
    portal_url: x.url_facturacion ?? "",
    datos_facturacion: datos,
  };
}
