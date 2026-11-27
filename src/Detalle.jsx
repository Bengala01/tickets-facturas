import { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import { CATEGORIAS, nombreRegimen, nombreUso, pesos, normalizarUrl } from "./catalogos.js";
import { buscarComercio, fechaLimite, diasRestantes, busquedaPortal } from "./directorio.js";
import { recordarPortal } from "./portales.js";
import { leerCfdi, adjuntarFactura, datosLlenado } from "./facturas.js";

function Copiable({ etiqueta, valor }) {
  const [ok, setOk] = useState(false);
  if (!valor) return null;
  const copiar = async () => {
    await navigator.clipboard.writeText(String(valor));
    setOk(true); setTimeout(() => setOk(false), 1200);
  };
  return (
    <button className="copiable" onClick={copiar}>
      <small>{etiqueta}</small>
      <span className="mono">{valor}</span>
      <em>{ok ? "✓ copiado" : "copiar"}</em>
    </button>
  );
}

export default function Detalle({ id, ir, perfiles }) {
  const [t, setT] = useState(null);
  const [fotoUrl, setFotoUrl] = useState(null);
  const [archivos, setArchivos] = useState({});
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase.from("tickets").select("*").eq("id", id).single().then(async ({ data }) => {
      setT(data);
      if (data?.foto_path) {
        const { data: s } = await supabase.storage.from("tickets").createSignedUrl(data.foto_path, 3600);
        setFotoUrl(s?.signedUrl);
      }
      const links = {};
      for (const k of ["factura_xml_path", "factura_pdf_path"]) {
        if (data?.[k]) links[k] = (await supabase.storage.from("tickets").createSignedUrl(data[k], 3600)).data?.signedUrl;
      }
      setArchivos(links);
    });
  }, [id]);

  if (!t) return <div className="centro">Cargando…</div>;
  const p = perfiles.find((x) => x.id === t.perfil_id);
  const extra = Object.entries(t.datos_facturacion ?? {});
  const info = buscarComercio(t.comercio);
  const limite = fechaLimite(t.fecha, t.comercio, t.datos_facturacion?.["Fecha límite para facturar"]);
  const dias = diasRestantes(limite);

  const resumen = [
    `Ticket: ${t.comercio ?? ""} ${t.sucursal ? "(" + t.sucursal + ")" : ""}`,
    `Fecha: ${t.fecha ?? ""}  Total: ${pesos(t.total)}`,
    t.folio && `Folio: ${t.folio}`,
    ...extra.map(([k, v]) => `${k}: ${v}`),
    "",
    p && "Datos para la factura:",
    p && `RFC: ${p.rfc}`,
    p && `Razón social: ${p.razon_social}`,
    p && `Régimen fiscal: ${p.regimen_fiscal} ${nombreRegimen(p.regimen_fiscal)}`,
    p && `Código postal: ${p.codigo_postal}`,
    p && `Uso de CFDI: ${p.uso_cfdi} ${nombreUso(p.uso_cfdi)}`,
    p && `Correo: ${p.correo}`,
  ].filter((x) => x !== false && x != null).join("\n");

  const cambiar = async (cambios) => {
    const { data } = await supabase.from("tickets").update(cambios).eq("id", id).select().single();
    if (data) setT(data);
  };

  // Guarda el portal en el ticket, lo recuerda y lo comparte con los demás usuarios.
  const guardarPortal = async (valor) => {
    const url = normalizarUrl(valor);
    await cambiar({ portal_url: url || null });
    if (url && t.comercio) await recordarPortal(t.comercio, url, { compartir: true });
  };

  const abrirPortal = () => {
    // Copia los datos para el llenado automático (sin esperar, para que el navegador no bloquee la ventana).
    navigator.clipboard?.writeText(datosLlenado(t, p)).catch(() => {});
    window.open(normalizarUrl(t.portal_url) || busquedaPortal(t.comercio), "_blank", "noopener");
  };

  const subirFactura = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    const xml = files.find((f) => /\.xml$/i.test(f.name) || f.type.includes("xml"));
    const pdf = files.find((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    if (!xml && !pdf) return setMsg("Elige el XML y/o el PDF de la factura.");
    try {
      const cfdi = xml ? leerCfdi(await xml.text()) : null;
      if (cfdi && t.total && Math.abs(cfdi.total - Number(t.total)) > 0.6 &&
        !window.confirm(`La factura es por ${pesos(cfdi.total)} y el ticket por ${pesos(t.total)}. ¿Adjuntarla de todos modos?`)) return;
      setT(await adjuntarFactura(t, { xml, pdf, cfdi }));
      setMsg("✓ Factura guardada y ticket marcado como facturado.");
    } catch (err) {
      setMsg(err.message);
    }
  };

  // Comparte por correo (u otra app) la foto del ticket con los datos fiscales.
  const compartir = async () => {
    const asunto = `Solicitud de factura · ${t.comercio ?? "ticket"} ${t.fecha ?? ""}`;
    const cuerpo = `Hola, solicito la factura del siguiente consumo:\n\n${resumen}\n\nGracias.`;
    try {
      if (fotoUrl && navigator.canShare) {
        const blob = await fetch(fotoUrl).then((r) => r.blob());
        const file = new File([blob], `ticket-${t.fecha ?? "foto"}.jpg`, { type: "image/jpeg" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: asunto, text: cuerpo, files: [file] });
          return;
        }
      }
    } catch (e) {
      if (e.name === "AbortError") return;
    }
    window.location.href = `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  };

  const borrar = async () => {
    if (!window.confirm("¿Borrar este ticket?")) return;
    if (t.foto_path) await supabase.storage.from("tickets").remove([t.foto_path]);
    await supabase.from("tickets").delete().eq("id", id);
    ir("tickets");
  };

  return (
    <section>
      <button className="link" onClick={() => ir("tickets")}>← Tickets</button>
      <div className="tarjeta">
        <div className="fila-sep">
          <h2>{CATEGORIAS[t.categoria]?.icono} {t.comercio || "Ticket"}</h2>
          <span className={t.estado === "facturado" ? "chip ok" : "chip"}>{t.estado}</span>
        </div>
        <div className="tenue">{t.fecha} · {pesos(t.total)} {t.sucursal && `· ${t.sucursal}`}</div>
        {t.estado !== "facturado" && limite && (
          <div className={dias <= 3 ? "aviso" : "tenue"}>
            {dias < 0 ? "⚠️ Probablemente ya venció el plazo para facturar" : `⏰ Factura antes del ${limite.toLocaleDateString("es-MX", { day: "numeric", month: "long" })} (${dias} día${dias === 1 ? "" : "s"})`}
            {!info?.dias && !info?.regla && " · plazo estimado, revisa el ticket"}
          </div>
        )}
        {info?.campos && <div className="tenue">Este portal suele pedir: {info.campos.join(", ")}</div>}
        {fotoUrl && <a href={fotoUrl} target="_blank" rel="noreferrer"><img className="miniatura" src={fotoUrl} alt="Ticket" /></a>}
      </div>

      <div className="acciones">
        <button className="primario grande" onClick={abrirPortal}>🌐 {t.portal_url ? "Abrir portal de facturación" : "Buscar portal de facturación"}</button>
        <small className="tenue centro-txt">Al abrirlo se copian tus datos: en la computadora usa el botón “Llenar factura” (ver Más).</small>
        <div className="fila">
          <button onClick={compartir}>✉️ Enviar por correo</button>
          <button onClick={() => navigator.clipboard.writeText(resumen)}>📋 Copiar todo</button>
        </div>
      </div>

      <h3>Datos del ticket</h3>
      <div className="copiables">
        <Copiable etiqueta="Folio / Ticket" valor={t.folio} />
        <Copiable etiqueta="Total" valor={t.total} />
        <Copiable etiqueta="Fecha" valor={t.fecha} />
        <Copiable etiqueta="Sucursal / Estación" valor={t.sucursal} />
        {extra.map(([k, v]) => <Copiable key={k} etiqueta={k} valor={v} />)}
      </div>

      <h3>Facturar a {p ? p.alias : ""}</h3>
      {p ? (
        <div className="copiables">
          <Copiable etiqueta="RFC" valor={p.rfc} />
          <Copiable etiqueta="Razón social" valor={p.razon_social} />
          <Copiable etiqueta="Código postal" valor={p.codigo_postal} />
          <Copiable etiqueta={`Régimen · ${nombreRegimen(p.regimen_fiscal)}`} valor={p.regimen_fiscal} />
          <Copiable etiqueta={`Uso CFDI · ${nombreUso(p.uso_cfdi)}`} valor={p.uso_cfdi} />
          <Copiable etiqueta="Correo" valor={p.correo} />
        </div>
      ) : <p className="tenue">Elige un RFC abajo.</p>}

      <div className="tarjeta formulario">
        <label>Comercio
          <input defaultValue={t.comercio ?? ""} onBlur={(e) => e.target.value !== (t.comercio ?? "") && cambiar({ comercio: e.target.value })} />
        </label>
        <label>Facturar a
          <select value={t.perfil_id ?? ""} onChange={(e) => cambiar({ perfil_id: e.target.value })}>
            {perfiles.map((x) => <option key={x.id} value={x.id}>{x.alias} · {x.rfc}</option>)}
          </select>
        </label>
        <label>Categoría
          <select value={t.categoria} onChange={(e) => cambiar({ categoria: e.target.value })}>
            {Object.entries(CATEGORIAS).map(([k, c]) => <option key={k} value={k}>{c.icono} {c.nombre}</option>)}
          </select>
        </label>
        <label>Portal de facturación
          <input type="url" defaultValue={t.portal_url ?? ""} placeholder="https://…" onBlur={(e) => e.target.value !== (t.portal_url ?? "") && guardarPortal(e.target.value)} />
        </label>
      </div>

      <h3>Factura</h3>
      <div className="tarjeta">
        {t.factura_uuid && <div className="tenue mono">UUID {t.factura_uuid}</div>}
        {(archivos.factura_xml_path || archivos.factura_pdf_path) ? (
          <div className="fila">
            {archivos.factura_pdf_path && <a className="boton" href={archivos.factura_pdf_path} target="_blank" rel="noreferrer">📄 Ver PDF</a>}
            {archivos.factura_xml_path && <a className="boton" href={archivos.factura_xml_path} target="_blank" rel="noreferrer">🧾 Ver XML</a>}
          </div>
        ) : <p className="tenue">Cuando te llegue la factura al correo, súbela aquí (XML y/o PDF).</p>}
        <label className="boton ancho">📎 Subir XML / PDF de la factura
          <input type="file" accept=".xml,.pdf,application/xml,text/xml,application/pdf" multiple hidden onChange={subirFactura} />
        </label>
        {msg && <p className="ayuda">{msg}</p>}
      </div>

      <div className="fila">
        {t.estado !== "facturado"
          ? <button className="primario" onClick={() => cambiar({ estado: "facturado" })}>✓ Ya lo facturé</button>
          : <button onClick={() => cambiar({ estado: "pendiente" })}>Marcar pendiente</button>}
        <button className="peligro" onClick={borrar}>Borrar</button>
      </div>
    </section>
  );
}
