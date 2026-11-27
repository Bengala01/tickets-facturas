export const CATEGORIAS = {
  supermercado: { nombre: "Súper y comida", icono: "🛒" },
  gasolina: { nombre: "Gasolina", icono: "⛽" },
  restaurantes: { nombre: "Restaurantes", icono: "🍽️" },
  tiendas: { nombre: "Tiendas", icono: "🏬" },
  ropa: { nombre: "Ropa", icono: "👕" },
  farmacia: { nombre: "Farmacia", icono: "💊" },
  servicios: { nombre: "Servicios", icono: "🧾" },
  otros: { nombre: "Otros", icono: "📦" },
};

// Catálogo SAT c_RegimenFiscal (los más comunes)
export const REGIMENES = [
  ["601", "General de Ley Personas Morales"],
  ["603", "Personas Morales con Fines no Lucrativos"],
  ["605", "Sueldos y Salarios"],
  ["606", "Arrendamiento"],
  ["612", "Personas Físicas con Actividades Empresariales y Profesionales"],
  ["616", "Sin obligaciones fiscales"],
  ["621", "Incorporación Fiscal"],
  ["625", "Plataformas Tecnológicas"],
  ["626", "Régimen Simplificado de Confianza (RESICO)"],
];

// Catálogo SAT c_UsoCFDI (los más comunes)
export const USOS_CFDI = [
  ["G01", "Adquisición de mercancías"],
  ["G03", "Gastos en general"],
  ["I04", "Equipo de cómputo y accesorios"],
  ["D01", "Honorarios médicos, dentales y hospitalarios"],
  ["D02", "Gastos médicos por incapacidad"],
  ["S01", "Sin efectos fiscales"],
  ["CP01", "Pagos"],
];

export const nombreRegimen = (c) => REGIMENES.find((r) => r[0] === c)?.[1] ?? c;
export const nombreUso = (c) => USOS_CFDI.find((u) => u[0] === c)?.[1] ?? c;

export const claveComercio = (c) =>
  (c || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export const pesos = (n) =>
  n == null ? "—" : Number(n).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

// Asegura que la dirección del portal abra como sitio externo (agrega https:// si falta).
export const normalizarUrl = (u) => {
  const s = (u || "").trim().replace(/\s+/g, "");
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : "https://" + s.replace(/^\/+/, "");
};
