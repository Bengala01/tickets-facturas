import { useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { CATEGORIAS, claveComercio, normalizarUrl } from "./catalogos.js";
import { ocrLocal, parsearTexto, parsearRespuestaClaude, PROMPT_CLAUDE } from "./lectura.js";

// Reduce la foto a máx. 1600 px y JPEG para que suba rápido y cueste menos leerla.
async function comprimir(file) {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  const base64 = await new Promise((r) => {
    const fr = new FileReader();
    fr.onload = () => r(fr.result.split(",")[1]);
    fr.readAsDataURL(blob);
  });
  return { blob, base64, url: URL.createObjectURL(blob) };
}

export default function Escanear({ ir, perfiles, session }) {
  const input = useRef();
  const [foto, setFoto] = useState(null);
  const [estado, setEstado] = useState("inicio"); // inicio | leyendo | revisar | guardando
  const [error, setError] = useState("");
  const [t, setT] = useState(null);
  const [progreso, setProgreso] = useState(0);
  const [respuesta, setRespuesta] = useState("");
  const porDefecto = perfiles.find((p) => p.predeterminado) ?? perfiles[0];

  const portalGuardado = async (comercio, portal) => {
    const { data: g } = await supabase.from("portales_usuario")
      .select("portal_url").eq("comercio_clave", claveComercio(comercio)).maybeSingle();
    return normalizarUrl(g?.portal_url || portal);
  };

  const tomar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(""); setProgreso(0); setEstado("leyendo");
    try {
      const f = await comprimir(file);
      setFoto(f);
      const texto = await ocrLocal(f.blob, setProgreso);
      const x = parsearTexto(texto);
      setT({ ...x, portal_url: await portalGuardado(x.comercio, x.portal_url), perfil_id: porDefecto?.id });
      setEstado("revisar");
    } catch (err) {
      console.error(err);
      setError("No se pudo leer la foto. Intenta de nuevo con más luz.");
      setEstado("inicio");
    } finally {
      e.target.value = "";
    }
  };

  // Comparte la foto con la app de Claude del usuario (sin costo extra para la app).
  const enviarAClaude = async () => {
    await navigator.clipboard?.writeText(PROMPT_CLAUDE).catch(() => {});
    const archivo = new File([foto.blob], "ticket.jpg", { type: "image/jpeg" });
    try {
      if (navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], text: PROMPT_CLAUDE });
        return;
      }
    } catch (err) {
      if (err.name === "AbortError") return;
    }
    // Computadora u otro navegador: descarga la foto y abre Claude con las instrucciones.
    const a = document.createElement("a");
    a.href = foto.url; a.download = "ticket.jpg"; a.click();
    window.open("https://claude.ai/new?q=" + encodeURIComponent(PROMPT_CLAUDE), "_blank", "noopener");
  };

  const usarRespuestaClaude = async () => {
    try {
      const x = parsearRespuestaClaude(respuesta);
      setT({ ...x, portal_url: await portalGuardado(x.comercio, x.portal_url), perfil_id: t.perfil_id });
      setRespuesta(""); setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  const guardar = async () => {
    setEstado("guardando");
    const ruta = `${session.user.id}/${crypto.randomUUID()}.jpg`;
    const sub = await supabase.storage.from("tickets").upload(ruta, foto.blob, { contentType: "image/jpeg" });
    if (sub.error) { setError(sub.error.message); return setEstado("revisar"); }
    const { data, error } = await supabase.from("tickets").insert({
      ...t, portal_url: normalizarUrl(t.portal_url) || null, total: t.total === "" ? null : Number(t.total), fecha: t.fecha || null, foto_path: ruta,
    }).select("id").single();
    if (error) { setError(error.message); return setEstado("revisar"); }
    if (t.portal_url && t.comercio) {
      await supabase.from("portales_usuario").upsert({ comercio_clave: claveComercio(t.comercio), portal_url: normalizarUrl(t.portal_url), updated_at: new Date().toISOString() });
    }
    ir("detalle", { id: data.id });
  };

  const campo = (k) => ({ value: t[k], onChange: (e) => setT({ ...t, [k]: e.target.value }) });

  return (
    <section>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={tomar} />

      {estado === "inicio" && (
        <div className="tarjeta centro-col">
          <p>Coloca el ticket sobre una superficie plana, con buena luz, y que se vea completo.</p>
          <button className="primario grande" onClick={() => input.current.click()}>📷 Tomar foto del ticket</button>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {estado === "leyendo" && (
        <div className="tarjeta centro-col">
          {foto && <img className="miniatura" src={foto.url} alt="" />}
          <div className="spinner" />
          <p>Leyendo el ticket… {progreso > 0 && `${progreso}%`}</p>
          <p className="tenue">La primera vez tarda un poco más mientras se descarga el lector.</p>
        </div>
      )}

      {(estado === "revisar" || estado === "guardando") && t && (
        <div className="tarjeta formulario">
          <img className="miniatura" src={foto.url} alt="Ticket" />
          <h2>Revisa los datos</h2>
          {error && <p className="error">{error}</p>}
          <details className="claude">
            <summary>¿Faltan datos? Léelo con tu app de Claude</summary>
            <ol>
              <li><button type="button" onClick={enviarAClaude}>📤 Enviar foto a Claude</button>
                <small>Elige Claude al compartir. Las instrucciones ya van incluidas (y copiadas, por si hay que pegarlas).</small></li>
              <li>Copia la respuesta de Claude y pégala aquí:
                <textarea rows={4} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} placeholder='{"comercio": …}' /></li>
            </ol>
            <button type="button" className="primario" disabled={!respuesta.trim()} onClick={usarRespuestaClaude}>Llenar con la respuesta</button>
          </details>
          <div className="categorias">
            {Object.entries(CATEGORIAS).map(([k, c]) => (
              <button key={k} type="button" className={t.categoria === k ? "chip-sel activo" : "chip-sel"} onClick={() => setT({ ...t, categoria: k })}>
                {c.icono} {c.nombre}
              </button>
            ))}
          </div>
          <label>Comercio<input {...campo("comercio")} /></label>
          <div className="fila">
            <label>Total<input inputMode="decimal" {...campo("total")} /></label>
            <label>Fecha<input type="date" {...campo("fecha")} /></label>
          </div>
          <label>Folio / No. de ticket<input className="mono" {...campo("folio")} /></label>
          <label>Sucursal / Estación<input {...campo("sucursal")} /></label>
          <label>RFC del comercio<input className="mono" {...campo("rfc_emisor")} /></label>
          {Object.entries(t.datos_facturacion).map(([k, v]) => (
            <label key={k}>{k}
              <input className="mono" value={v} onChange={(e) => setT({ ...t, datos_facturacion: { ...t.datos_facturacion, [k]: e.target.value } })} />
            </label>
          ))}
          <label>Portal de facturación<input type="url" placeholder="https://…" {...campo("portal_url")} /></label>
          <label>Facturar a
            <select {...campo("perfil_id")}>{perfiles.map((p) => <option key={p.id} value={p.id}>{p.alias} · {p.rfc}</option>)}</select>
          </label>
          <div className="fila">
            <button type="button" onClick={() => { setT(null); setEstado("inicio"); }}>Repetir foto</button>
            <button className="primario" disabled={estado === "guardando"} onClick={guardar}>{estado === "guardando" ? "Guardando…" : "Guardar"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
