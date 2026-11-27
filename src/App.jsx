import { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import Login from "./Login.jsx";
import Perfiles from "./Perfiles.jsx";
import Escanear from "./Escanear.jsx";
import Tickets from "./Tickets.jsx";
import Detalle from "./Detalle.jsx";
import Herramientas from "./Herramientas.jsx";

export default function App() {
  const [session, setSession] = useState(undefined);
  const [vista, setVista] = useState({ nombre: "tickets" });
  const [perfiles, setPerfiles] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const cargarPerfiles = async () => {
    const { data } = await supabase.from("perfiles_fiscales").select("*").order("created_at");
    setPerfiles(data ?? []);
    return data ?? [];
  };

  useEffect(() => {
    if (!session) return;
    cargarPerfiles().then((p) => {
      if (p.length === 0) setVista({ nombre: "perfiles" });
    });
  }, [session]);

  if (session === undefined) return <div className="centro">Cargando…</div>;
  if (!session) return <Login />;

  const ir = (nombre, extra = {}) => setVista({ nombre, ...extra });

  return (
    <div className="app">
      <header className="barra">
        <strong onClick={() => ir("tickets")}>🧾 Mis Tickets</strong>
        <span className="correo">{session.user.email}</span>
      </header>

      <main>
        {vista.nombre === "tickets" && <Tickets ir={ir} perfiles={perfiles} />}
        {vista.nombre === "escanear" && <Escanear ir={ir} perfiles={perfiles} session={session} />}
        {vista.nombre === "detalle" && <Detalle id={vista.id} ir={ir} perfiles={perfiles} />}
        {vista.nombre === "mas" && <Herramientas perfiles={perfiles} />}
        {vista.nombre === "perfiles" && <Perfiles perfiles={perfiles} recargar={cargarPerfiles} ir={ir} />}
      </main>

      <nav className="menu">
        <button className={vista.nombre === "tickets" ? "activo" : ""} onClick={() => ir("tickets")}>📋<span>Tickets</span></button>
        <button className="escanear" onClick={() => ir("escanear")} disabled={perfiles.length === 0}>📷<span>Escanear</span></button>
        <button className={vista.nombre === "perfiles" ? "activo" : ""} onClick={() => ir("perfiles")}>👤<span>Mis RFC</span></button>
        <button className={vista.nombre === "mas" ? "activo" : ""} onClick={() => ir("mas")}>✨<span>Más</span></button>
      </nav>
    </div>
  );
}
