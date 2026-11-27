import { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import { CATEGORIAS, pesos } from "./catalogos.js";

// Muchos comercios solo permiten facturar dentro del mes de compra.
const venceProntoEsteMes = (fecha) => {
  if (!fecha) return false;
  const f = new Date(fecha + "T12:00:00");
  const hoy = new Date();
  const finMes = new Date(f.getFullYear(), f.getMonth() + 1, 0);
  const dias = (finMes - hoy) / 86400000;
  return dias >= 0 && dias <= 5;
};
const delMesPasado = (fecha) => {
  if (!fecha) return false;
  const f = new Date(fecha + "T12:00:00");
  const hoy = new Date();
  return f.getFullYear() * 12 + f.getMonth() < hoy.getFullYear() * 12 + hoy.getMonth();
};

export default function Tickets({ ir, perfiles }) {
  const [tickets, setTickets] = useState(null);
  const [estado, setEstado] = useState("pendiente");
  const [cat, setCat] = useState("todas");

  useEffect(() => {
    supabase.from("tickets").select("id,comercio,categoria,total,fecha,estado,perfil_id,created_at")
      .order("created_at", { ascending: false }).limit(500)
      .then(({ data }) => setTickets(data ?? []));
  }, []);

  if (!tickets) return <div className="centro">Cargando…</div>;

  const visibles = tickets.filter((t) => (estado === "todos" || t.estado === estado) && (cat === "todas" || t.categoria === cat));
  const pendientes = tickets.filter((t) => t.estado === "pendiente");
  const urgentes = pendientes.filter((t) => venceProntoEsteMes(t.fecha));
  const totalPend = pendientes.reduce((s, t) => s + Number(t.total || 0), 0);
  const alias = (id) => perfiles.find((p) => p.id === id)?.alias;

  return (
    <section>
      <div className="resumen">
        <div><b>{pendientes.length}</b><span>por facturar</span></div>
        <div><b>{pesos(totalPend)}</b><span>pendiente</span></div>
      </div>
      {urgentes.length > 0 && (
        <div className="aviso">⏰ {urgentes.length} ticket(s) de este mes: factúralos antes de fin de mes.</div>
      )}

      <div className="filtros">
        {["pendiente", "facturado", "todos"].map((e) => (
          <button key={e} className={estado === e ? "chip-sel activo" : "chip-sel"} onClick={() => setEstado(e)}>
            {e === "pendiente" ? "Pendientes" : e === "facturado" ? "Facturados" : "Todos"}
          </button>
        ))}
      </div>
      <div className="filtros scroll">
        <button className={cat === "todas" ? "chip-sel activo" : "chip-sel"} onClick={() => setCat("todas")}>Todas</button>
        {Object.entries(CATEGORIAS).map(([k, c]) => (
          <button key={k} className={cat === k ? "chip-sel activo" : "chip-sel"} onClick={() => setCat(k)}>{c.icono} {c.nombre}</button>
        ))}
      </div>

      {visibles.length === 0 && (
        <div className="vacio">
          <p>No hay tickets aquí.</p>
          <button className="primario" onClick={() => ir("escanear")}>📷 Escanear un ticket</button>
        </div>
      )}

      {visibles.map((t) => (
        <button key={t.id} className="item" onClick={() => ir("detalle", { id: t.id })}>
          <span className="icono">{CATEGORIAS[t.categoria]?.icono}</span>
          <span className="cuerpo">
            <b>{t.comercio || "Sin nombre"}</b>
            <small>
              {t.fecha ?? "sin fecha"}{alias(t.perfil_id) ? ` · ${alias(t.perfil_id)}` : ""}
              {t.estado === "pendiente" && delMesPasado(t.fecha) && <span className="chip alerta">mes pasado</span>}
              {t.estado === "facturado" && <span className="chip ok">facturado</span>}
            </small>
          </span>
          <span className="monto">{pesos(t.total)}</span>
        </button>
      ))}
    </section>
  );
}
