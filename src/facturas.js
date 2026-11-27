import { supabase } from "./supabase.js";

// Lee un XML de CFDI (3.3 o 4.0) y devuelve los datos clave.
export function leerCfdi(texto) {
  const doc = new DOMParser().parseFromString(texto, "application/xml");
  const uno = (tag) => doc.getElementsByTagNameNS("*", tag)[0];
  const comp = uno("Comprobante");
  if (!comp) throw new Error("No es un XML de factura (CFDI).");
  const emisor = uno("Emisor"), receptor = uno("Receptor"), timbre = uno("TimbreFiscalDigital");
  return {
    uuid: timbre?.getAttribute("UUID")?.toUpperCase() ?? null,
    total: Number(comp.getAttribute("Total")),
    fecha: (comp.getAttribute("Fecha") || "").slice(0, 10),
    emisor_rfc: emisor?.getAttribute("Rfc") ?? "",
    emisor_nombre: emisor?.getAttribute("Nombre") ?? "",
    receptor_rfc: receptor?.getAttribute("Rfc") ?? "",
  };
}

// Busca el ticket pendiente que corresponde a la factura: mismo total y, si se puede, mismo RFC.
export function emparejar(cfdi, tickets, perfiles) {
  const misRfc = new Set(perfiles.map((p) => p.rfc));
  const candidatos = tickets.filter((t) =>
    t.estado !== "facturado" && t.total != null && Math.abs(Number(t.total) - cfdi.total) < 0.6 &&
    (!t.rfc_emisor || !cfdi.emisor_rfc || t.rfc_emisor === cfdi.emisor_rfc));
  if (!candidatos.length) return null;
  const f = new Date(cfdi.fecha);
  const puntaje = (t) =>
    (t.rfc_emisor === cfdi.emisor_rfc ? -1000 : 0) +
    (perfiles.find((p) => p.id === t.perfil_id)?.rfc === cfdi.receptor_rfc ? -500 : 0) +
    (t.fecha ? Math.abs(f - new Date(t.fecha)) / 86400000 : 60);
  candidatos.sort((a, b) => puntaje(a) - puntaje(b));
  return { ticket: candidatos[0], esDeOtroRfc: cfdi.receptor_rfc && !misRfc.has(cfdi.receptor_rfc) };
}

// Sube XML y/o PDF al ticket y lo marca como facturado.
export async function adjuntarFactura(ticket, { xml, pdf, cfdi }) {
  const { data: { user } } = await supabase.auth.getUser();
  const base = `${user.id}/facturas/${cfdi?.uuid || ticket.id}`;
  const cambios = { estado: "facturado" };
  if (xml) {
    const r = await supabase.storage.from("tickets").upload(base + ".xml", xml, { contentType: "application/xml", upsert: true });
    if (r.error) throw r.error;
    cambios.factura_xml_path = base + ".xml";
  }
  if (pdf) {
    const r = await supabase.storage.from("tickets").upload(base + ".pdf", pdf, { contentType: "application/pdf", upsert: true });
    if (r.error) throw r.error;
    cambios.factura_pdf_path = base + ".pdf";
  }
  if (cfdi) Object.assign(cambios, { factura_uuid: cfdi.uuid, factura_fecha: cfdi.fecha || null, factura_total: cfdi.total, rfc_emisor: ticket.rfc_emisor || cfdi.emisor_rfc });
  const { data, error } = await supabase.from("tickets").update(cambios).eq("id", ticket.id).select().single();
  if (error) throw error;
  return data;
}

// Datos que copia el botón "llenado automático" para la extensión/marcador del navegador.
export const datosLlenado = (t, p) => JSON.stringify({
  _misTickets: 1,
  rfc: p?.rfc, razon_social: p?.razon_social, codigo_postal: p?.codigo_postal,
  regimen_fiscal: p?.regimen_fiscal, uso_cfdi: p?.uso_cfdi, correo: p?.correo,
  folio: t?.folio, total: t?.total, fecha: t?.fecha, sucursal: t?.sucursal,
  extra: t?.datos_facturacion ?? {},
});
