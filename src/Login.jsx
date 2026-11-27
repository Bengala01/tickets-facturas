import { useState } from "react";
import { supabase } from "./supabase.js";

// Acceso sin contraseña: se envía un código de 6 dígitos al correo.
export default function Login() {
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setCargando(true); setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email: correo.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setCargando(false);
    if (error) setError(error.message); else setEnviado(true);
  };

  const verificar = async (e) => {
    e.preventDefault();
    setCargando(true); setError("");
    const { error } = await supabase.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: "email" });
    setCargando(false);
    if (error) setError("Código incorrecto o vencido");
  };

  return (
    <div className="login">
      <div className="logo">🧾</div>
      <h1>Mis Tickets</h1>
      <p>Escanea tus tickets y factúralos en un momento.</p>
      {!enviado ? (
        <form onSubmit={enviar}>
          <label>Tu correo
            <input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@correo.com" autoComplete="email" />
          </label>
          <button className="primario" disabled={cargando}>{cargando ? "Enviando…" : "Entrar"}</button>
        </form>
      ) : (
        <form onSubmit={verificar}>
          <p>Te mandamos un correo a <b>{correo}</b>. Abre el enlace o escribe el código.</p>
          <label>Código
            <input inputMode="numeric" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="123456" autoComplete="one-time-code" />
          </label>
          <button className="primario" disabled={cargando || codigo.length < 6}>Verificar</button>
          <button type="button" className="link" onClick={() => setEnviado(false)}>Usar otro correo</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
