import { useState } from "react";
import { supabase } from "./supabase.js";
import { REGIMENES, USOS_CFDI, nombreRegimen, nombreUso } from "./catalogos.js";

const VACIO = { alias: "", rfc: "", razon_social: "", regimen_fiscal: "612", codigo_postal: "", uso_cfdi: "G03", correo: "", predeterminado: false };
const RFC_RE = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

export default function Perfiles({ perfiles, recargar, ir }) {
  const [editando, setEditando] = useState(perfiles.length === 0 ? { ...VACIO, predeterminado: true } : null);
  const [error, setError] = useState("");

  const guardar = async (e) => {
    e.preventDefault();
    const p = { ...editando, rfc: editando.rfc.trim().toUpperCase(), razon_social: editando.razon_social.trim().toUpperCase() };
    if (!RFC_RE.test(p.rfc)) return setError("El RFC no tiene un formato válido (12 o 13 caracteres).");
    setError("");
    if (p.predeterminado) {
      await supabase.from("perfiles_fiscales").update({ predeterminado: false }).neq("id", p.id ?? "00000000-0000-0000-0000-000000000000");
    }
    const { id, user_id, created_at, ...datos } = p;
    const { error } = id
      ? await supabase.from("perfiles_fiscales").update(datos).eq("id", id)
      : await supabase.from("perfiles_fiscales").insert(datos);
    if (error) return setError(error.message);
    const lista = await recargar();
    setEditando(null);
    if (perfiles.length === 0 && lista.length > 0) ir("escanear");
  };

  const borrar = async (id) => {
    if (!window.confirm("¿Borrar este RFC?")) return;
    await supabase.from("perfiles_fiscales").delete().eq("id", id);
    recargar();
  };

  const ponerClave = async () => {
    const password = window.prompt("Nueva contraseña (mínimo 6 caracteres):");
    if (!password) return;
    const { error } = await supabase.auth.updateUser({ password });
    window.alert(error ? "No se pudo: " + error.message : "Listo. Ya puedes entrar con tu correo y esta contraseña.");
  };

  const campo = (k) => ({ value: editando[k], onChange: (e) => setEditando({ ...editando, [k]: e.target.value }) });

  if (editando) {
    return (
      <form className="tarjeta formulario" onSubmit={guardar}>
        <h2>{editando.id ? "Editar RFC" : perfiles.length === 0 ? "Primero, tus datos fiscales" : "Nuevo RFC"}</h2>
        {perfiles.length === 0 && <p className="ayuda">Se usan para llenar los portales de facturación. Tal como aparecen en tu Constancia de Situación Fiscal.</p>}
        <label>Nombre para identificarlo<input required placeholder="Personal, Empresa…" {...campo("alias")} /></label>
        <label>RFC<input required maxLength={13} style={{ textTransform: "uppercase" }} {...campo("rfc")} /></label>
        <label>Nombre o razón social<input required style={{ textTransform: "uppercase" }} {...campo("razon_social")} /></label>
        <label>Régimen fiscal
          <select {...campo("regimen_fiscal")}>{REGIMENES.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select>
        </label>
        <label>Código postal fiscal<input required inputMode="numeric" maxLength={5} pattern="\d{5}" {...campo("codigo_postal")} /></label>
        <label>Uso de CFDI
          <select {...campo("uso_cfdi")}>{USOS_CFDI.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select>
        </label>
        <label>Correo donde recibes facturas<input required type="email" {...campo("correo")} /></label>
        <label className="check"><input type="checkbox" checked={editando.predeterminado} onChange={(e) => setEditando({ ...editando, predeterminado: e.target.checked })} /> Usar por defecto</label>
        {error && <p className="error">{error}</p>}
        <div className="fila">
          {perfiles.length > 0 && <button type="button" onClick={() => setEditando(null)}>Cancelar</button>}
          <button className="primario">Guardar</button>
        </div>
      </form>
    );
  }

  return (
    <section>
      <h2>Mis RFC</h2>
      {perfiles.map((p) => (
        <div className="tarjeta" key={p.id}>
          <div className="fila-sep">
            <strong>{p.alias}{p.predeterminado && <span className="chip">por defecto</span>}</strong>
            <span>
              <button className="link" onClick={() => setEditando(p)}>Editar</button>
              <button className="link peligro" onClick={() => borrar(p.id)}>Borrar</button>
            </span>
          </div>
          <div className="mono">{p.rfc}</div>
          <div>{p.razon_social}</div>
          <div className="tenue">{p.regimen_fiscal} {nombreRegimen(p.regimen_fiscal)} · CP {p.codigo_postal} · {p.uso_cfdi} {nombreUso(p.uso_cfdi)}</div>
          <div className="tenue">{p.correo}</div>
        </div>
      ))}
      <button className="primario ancho" onClick={() => setEditando({ ...VACIO })}>+ Agregar RFC</button>
      <button className="link ancho" onClick={ponerClave}>🔑 Poner o cambiar mi contraseña</button>
      <button className="link ancho" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
    </section>
  );
}
