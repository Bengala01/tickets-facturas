import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { CATEGORIAS, pesos } from "./catalogos.js";
import { leerCfdi, emparejar, adjuntarFactura } from "./facturas.js";
import { MARCADOR } from "./marcador.js";

const mesActual = () => new Date().toISOString().slice(0, 7);

function SubirFacturas({ perfiles }) {
  const [resultados, setResultados] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [trabajando, setTrabajando] = useState(false);

  const cargar = () => supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(1000).then(({ data }) => setTickets(data ?? []));
  useEffect(() => { cargar(); }, []);

  const procesar = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    setTrabajando(true);
    const pdfs = Object.fromEntries(files.filter((f) => /\.pdf$/i.test(f.name)).map((f) => [f.name.replace(/\.pdf$/i, "").toLowerCase(), f]));
    const xmls = files.filter((f) => /\.xml$/i.test(f.name));
    let pendientes = [...tickets];
    const salida = [];
    for (const xml of xmls) {
      const base = xml.name.replace(/\.xml$/i, "").toLowerCase();
      try {
        const cfdi = leerCfdi(await xml.text());
        const pdf = pdfs[base] ?? Object.entries(pdfs).find(([k]) => cfdi.uuid && k.toUpperCase().includes(cfdi.uuid))?.[1];
        const m = emparejar(cfdi, pendientes, perfiles);
        if (m) {
          const t = await adjuntarFactura(m.ticket, { xml, pdf, cfdi });
          pendientes = pendientes.map((x) => (x.id === t.id ? t : x));
          salida.push({ nombre: xml.name, ok: true, texto: `${t.comercio ?? "Ticket"} · ${pesos(t.total)} · ${t.fecha ?? ""}` });
        } else {
          salida.push({ nombre: xml.name, ok: false, cfdi, xml, pdf, texto: `${cfdi.emisor_nombre || cfdi.emisor_rfc} · ${pesos(cfdi.total)} · ${cfdi.fecha}` });
        }
      } catch (err) {
        salida.push({ nombre: xml.name, ok: false, texto: err.message });
      }
    }
    if (!xmls.length) salida.push({ nombre: "", ok: false, texto: "Sube el XML de cada factura (el PDF solo es opcional)." });
    setTickets(pendientes);
    setResultados(salida);
    setTrabajando(false);
  };

  const asignar = async (i, ticketId) => {
    const r = resultados[i];
    const t = await adjuntarFactura(tickets.find((x) => x.id === ticketId), r);
    setTickets(tickets.map((x) => (x.id === t.id ? t : x)));
    setResultados(resultados.map((x, j) => (j === i ? { ...x, ok: true, texto: `${t.comercio ?? "Ticket"} · ${pesos(t.total)}` } : x)));
  };

  const sinFacturar = tickets.filter((t) => t.estado !== "facturado");

  return (
    <div className="tarjeta">
      <h2>📥 Subir facturas</h2>
      <p className="tenue">Descarga del correo los XML (y PDF) de tus facturas y súbelos juntos. La app encuentra su ticket por el total y el RFC del comercio, y lo marca como facturado.</p>
      <label className="boton ancho primario">{trabajando ? "Procesando…" : "Elegir archivos XML / PDF"}
        <input type="file" multiple accept=".xml,.pdf,application/xml,text/xml,application/pdf" hidden onChange={procesar} disabled={trabajando} />
      </label>
      {resultados.map((r, i) => (
        <div key={i} className="resultado">
          <span>{r.ok ? "✅" : "⚠️"} {r.texto}</span>
          {!r.ok && r.cfdi && (
            <select defaultValue="" onChange={(e) => e.target.value && asignar(i, e.target.value)}>
              <option value="">Sin ticket que coincida. Elegir a mano…</option>
              {sinFacturar.map((t) => <option key={t.id} value={t.id}>{t.fecha} · {t.comercio} · {pesos(t.total)}</option>)}
            </select>
          )}
        </div>
      ))}
    </div>
  );
}

function Reporte({ perfiles }) {
  const [mes, setMes] = useState(mesActual());
  const [trabajando, setTrabajando] = useState(false);

  const descargar = async () => {
    setTrabajando(true);
    const [a, m] = mes.split("-").map(Number);
    const fin = new Date(a, m, 0).getDate();
    const { data } = await supabase.from("tickets").select("*").gte("fecha", `${mes}-01`).lte("fecha", `${mes}-${fin}`).order("fecha");
    const XLSX = await import("xlsx");
    const perfil = (id) => perfiles.find((p) => p.id === id);
    const filas = (data ?? []).map((t) => ({
      Fecha: t.fecha,
      Comercio: t.comercio,
      Categoría: CATEGORIAS[t.categoria]?.nombre ?? t.categoria,
      Total: t.total != null ? Number(t.total) : null,
      "RFC comercio": t.rfc_emisor,
      Folio: t.folio,
      "Facturar a": perfil(t.perfil_id)?.alias,
      "RFC receptor": perfil(t.perfil_id)?.rfc,
      Estado: t.estado,
      "UUID factura": t.factura_uuid,
      "Total factura": t.factura_total != null ? Number(t.factura_total) : null,
    }));
    const resumen = [];
    for (const p of [...perfiles, { id: null, alias: "Sin RFC" }]) {
      for (const [k, c] of Object.entries(CATEGORIAS)) {
        const ts = (data ?? []).filter((t) => (t.perfil_id ?? null) === p.id && t.categoria === k);
        if (!ts.length) continue;
        const suma = (xs) => xs.reduce((s, t) => s + Number(t.total || 0), 0);
        const fact = ts.filter((t) => t.estado === "facturado");
        resumen.push({ RFC: p.rfc ?? "", Nombre: p.alias, Categoría: c.nombre, Tickets: ts.length, Total: suma(ts), Facturado: suma(fact), Pendiente: suma(ts) - suma(fact) });
      }
    }
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas.length ? filas : [{ Fecha: "Sin tickets este mes" }]), "Tickets");
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(resumen.length ? resumen : [{ RFC: "Sin datos" }]), "Resumen");
    XLSX.writeFile(libro, `tickets-${mes}.xlsx`);
    setTrabajando(false);
  };

  return (
    <div className="tarjeta formulario">
      <h2>📊 Reporte para el contador</h2>
      <p className="tenue">Excel del mes con todos tus tickets (hoja Tickets) y un resumen por RFC y categoría con lo facturado y lo pendiente.</p>
      <label>Mes<input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
      <button className="primario ancho" onClick={descargar} disabled={trabajando}>{trabajando ? "Generando…" : "Descargar Excel"}</button>
    </div>
  );
}

function Recordatorio() {
  // Evento mensual en el calendario del teléfono (día 25, con aviso), sin servidores ni costos.
  const descargar = () => {
    const hoy = new Date();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth() + (hoy.getDate() > 25 ? 1 : 0), 25);
    const f = `${inicio.getFullYear()}${String(inicio.getMonth() + 1).padStart(2, "0")}25`;
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mis Tickets//ES", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:mis-tickets-recordatorio@${location.host}`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART:${f}T100000`, `DTEND:${f}T103000`,
      "RRULE:FREQ=MONTHLY;BYMONTHDAY=25",
      "SUMMARY:🧾 Facturar tickets del mes",
      `DESCRIPTION:Quedan pocos días del mes. Abre Mis Tickets y factura los pendientes: ${location.origin}`,
      `URL:${location.origin}`,
      "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:Facturar tickets del mes", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "recordatorio-facturar.ics";
    a.click();
  };
  return (
    <div className="tarjeta">
      <h2>⏰ Recordatorio de fin de mes</h2>
      <p className="tenue">Agrega a tu calendario un aviso cada día 25 para facturar los tickets pendientes. Además, la lista de tickets te marca los que están por vencer según el plazo de cada comercio.</p>
      <button className="primario ancho" onClick={descargar}>Agregar a mi calendario</button>
    </div>
  );
}

function Llenado() {
  const enlace = useRef();
  useEffect(() => { enlace.current?.setAttribute("href", MARCADOR); }, []);
  return (
    <div className="tarjeta">
      <h2>✨ Llenado automático (computadora)</h2>
      <p className="tenue">Un botón para la barra de marcadores de tu navegador que llena RFC, razón social, CP, régimen, uso de CFDI, correo, folio, total y fecha en el portal.</p>
      <ol className="pasos">
        <li>Abre esta app en la computadora (Chrome, Edge o Safari) y muestra la barra de marcadores (Ctrl+Shift+B / Cmd+Shift+B).</li>
        <li>Arrastra este botón a la barra: <a ref={enlace} className="marcador" onClick={(e) => { e.preventDefault(); alert("Arrástralo a tu barra de marcadores; no se usa aquí."); }}>🧾 Llenar factura</a></li>
        <li>En el ticket toca <b>Abrir portal de facturación</b> (eso copia tus datos).</li>
        <li>En el portal, toca <b>🧾 Llenar factura</b> en tu barra. Si el navegador pide permiso para leer el portapapeles, acepta.</li>
      </ol>
      <p className="tenue">Revisa siempre antes de enviar: cada portal es distinto y algunos campos (captchas, selects especiales) hay que llenarlos a mano.</p>
    </div>
  );
}

export default function Herramientas({ perfiles }) {
  return (
    <section>
      <SubirFacturas perfiles={perfiles} />
      <Reporte perfiles={perfiles} />
      <Recordatorio />
      <Llenado />
    </section>
  );
}
