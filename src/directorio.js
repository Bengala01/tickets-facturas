// Directorio de comercios comunes: plazos para facturar y qué datos del ticket piden.
// Los portales oficiales cambian seguido; la app usa primero el que imprime el ticket,
// luego el que guardó algún usuario, y si no, busca el portal oficial.
// Plazos tomados de guías públicas (orientativos): el ticket manda.
import { claveComercio } from "./catalogos.js";

const D = (nombre, claves, opciones = {}) => ({ nombre, claves, ...opciones });

export const DIRECTORIO = [
  D("Walmart", ["walmart", "nueva wal mart", "wal mart"], { dias: 30, campos: ["TC#", "TR#"], portal: "https://facturacion.walmartmexico.com.mx/" }),
  D("Bodega Aurrera", ["aurrera"], { dias: 30, campos: ["TC#", "TR#"], portal: "https://facturacion.walmartmexico.com.mx/" }),
  D("Sam's Club", ["sam s club", "sams club", "sams"], { dias: 30, campos: ["TC#", "TR#"], portal: "https://facturacion.walmartmexico.com.mx/" }),
  D("Soriana", ["soriana"], { dias: 70 }),
  D("Chedraui", ["chedraui"], { regla: "mes+10" }),
  D("OXXO", ["oxxo"], { dias: 7, campos: ["Folio", "Tienda"] }),
  D("OXXO Gas", ["oxxo gas"], { dias: 2 }),
  D("H-E-B", ["h e b", "heb"], {}),
  D("La Comer", ["la comer", "fresko", "city market", "sumesa"], {}),
  D("Costco", ["costco"], {}),
  D("7-Eleven", ["7 eleven", "siete eleven"], {}),
  D("Pemex", ["pemex"], { dias: 7, campos: ["Folio web", "Estación"], portal: "https://facturacion.pemex.com" }),
  D("G500", ["g500"], { dias: 3, campos: ["Folio web"], portal: "https://g500network.org" }),
  D("BP", ["bp"], { dias: 7 }),
  D("Hidrosina", ["hidrosina"], { dias: 7 }),
  D("Petro Seven", ["petro seven", "petro 7"], { dias: 7 }),
  D("Shell", ["shell"], { dias: 7 }),
  D("Mobil", ["mobil"], { dias: 7 }),
  D("Oktan", ["oktan"], { dias: 1 }),
  D("Starbucks", ["starbucks"], { dias: 30 }),
  D("Vips", ["vips"], { dias: 30 }),
  D("Domino's", ["domino"], { dias: 30 }),
  D("Burger King", ["burger king"], { dias: 30 }),
  D("Sanborns", ["sanborns"], { dias: 7 }),
  D("CAPUFE", ["capufe"], { dias: 30 }),
  D("Home Depot", ["home depot"], {}),
  D("Liverpool", ["liverpool"], {}),
  D("Office Depot", ["office depot"], {}),
  D("Farmacias Guadalajara", ["farmacias guadalajara"], {}),
  D("Farmacias Benavides", ["benavides"], {}),
  D("Farmacias del Ahorro", ["del ahorro"], {}),
];

export function buscarComercio(nombre) {
  const c = " " + claveComercio(nombre) + " ";
  return DIRECTORIO.find((d) => d.claves.some((k) => c.includes(" " + k + " "))) ?? null;
}

// Fecha límite estimada para facturar (Date) o null si no se conoce.
export function fechaLimite(fecha, comercio, limiteImpreso) {
  if (limiteImpreso) return new Date(limiteImpreso + "T23:59:59");
  if (!fecha) return null;
  const d = buscarComercio(comercio);
  const f = new Date(fecha + "T23:59:59");
  if (d?.regla === "mes+10") return new Date(f.getFullYear(), f.getMonth() + 1, 10, 23, 59);
  if (d?.dias) return new Date(f.getTime() + d.dias * 86400000);
  // Desconocido: muchos comercios solo dejan facturar dentro del mes de compra.
  return new Date(f.getFullYear(), f.getMonth() + 1, 0, 23, 59);
}

export const diasRestantes = (limite) => (limite ? Math.ceil((limite - new Date()) / 86400000) : null);

export const busquedaPortal = (comercio) =>
  `https://www.google.com/search?q=${encodeURIComponent("portal oficial facturación " + (comercio ?? "") + " ticket")}`;
