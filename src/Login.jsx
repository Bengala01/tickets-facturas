import { useState } from "react";
import { supabase } from "./supabase.js";

const traducir = (m = "") => {
  if (/rate limit/i.test(m)) return "Se alcanzó el límite de correos por hora. Usa tu contraseña o intenta más tarde.";
  if (/invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
  if (/already registered/i.test(m)) return "Ese correo ya tiene cuenta. Entra con tu contraseña.";
  if (/at least 6/i.test(m)) return "La contraseña debe tener al menos 6 caracteres.";
  if (/not confirmed/i.test(m)) return "Falta confirmar el correo. Revisa tu bandeja de entrada.";
  return m;
};

// Acceso con correo y contraseña (no manda correos). Enlace al correo como alternativa.
export default function Login() {
  const [modo, setModo] = useState("entrar"); // entrar | crear | enlace
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setCargando(true); setError(""); setAviso("");
    const email = correo.trim();
    let res;
    if (modo === "entrar") res = await supabase.auth.signInWithPassword({ email, password: clave });
    else if (modo === "crear") {
      res = await supabase.auth.signUp({ email, password: clave, options: { emailRedirectTo: window.location.origin } });
      if (!res.error && !res.data.session) setAviso("Te mandamos un correo para confirmar tu cuenta. Ábrelo y luego entra con tu contraseña.");
    } else {
      res = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
      if (!res.error) setAviso(`Te mandamos un enlace a ${email}. Ábrelo desde este mismo teléfono.`);
    }
    setCargando(false);
    if (res.error) setError(traducir(res.error.message));
  };

  const cambiar = (m) => { setModo(m); setError(""); setAviso(""); };

  return (
    <div className="login">
      <div className="logo">🧾</div>
      <h1>Mis Tickets</h1>
      <p>Escanea tus tickets y factúralos en un momento.</p>
      <div className="pestanas">
        <button className={modo === "entrar" ? "activo" : ""} onClick={() => cambiar("entrar")}>Entrar</button>
        <button className={modo === "crear" ? "activo" : ""} onClick={() => cambiar("crear")}>Crear cuenta</button>
      </div>
      <form onSubmit={enviar}>
        <label>Correo
          <input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@correo.com" autoComplete="email" />
        </label>
        {modo !== "enlace" && (
          <label>Contraseña
            <input type="password" required minLength={6} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete={modo === "crear" ? "new-password" : "current-password"} />
          </label>
        )}
        <button className="primario" disabled={cargando}>
          {cargando ? "Un momento…" : modo === "entrar" ? "Entrar" : modo === "crear" ? "Crear cuenta" : "Mandar enlace"}
        </button>
        {modo !== "enlace"
          ? <button type="button" className="link" onClick={() => cambiar("enlace")}>¿Sin contraseña? Entrar con enlace al correo</button>
          : <button type="button" className="link" onClick={() => cambiar("entrar")}>Entrar con contraseña</button>}
      </form>
      {aviso && <p className="ayuda">{aviso}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
