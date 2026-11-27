import { supabase } from "./supabase.js";
import { claveComercio, normalizarUrl } from "./catalogos.js";
import { buscarComercio } from "./directorio.js";

// Orden: el que tú guardaste > el impreso en el ticket > el que guardó otro usuario > el del directorio.
export async function resolverPortal(comercio, impreso) {
  const clave = claveComercio(comercio);
  if (clave) {
    const { data: mio } = await supabase.from("portales_usuario").select("portal_url").eq("comercio_clave", clave).maybeSingle();
    if (mio?.portal_url) return normalizarUrl(mio.portal_url);
  }
  if (impreso) return normalizarUrl(impreso);
  if (clave) {
    const { data: comun } = await supabase.from("portales_comunes").select("portal_url").eq("comercio_clave", clave).maybeSingle();
    if (comun?.portal_url) return comun.portal_url;
  }
  return buscarComercio(comercio)?.portal ?? "";
}

// Recuerda el portal para ti y lo comparte con los demás usuarios.
export async function recordarPortal(comercio, url, { compartir = false } = {}) {
  const clave = claveComercio(comercio);
  const portal = normalizarUrl(url);
  if (!clave || !portal) return;
  await supabase.from("portales_usuario").upsert({ comercio_clave: clave, portal_url: portal, updated_at: new Date().toISOString() });
  if (compartir) {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("portales_comunes").upsert({ comercio_clave: clave, portal_url: portal, updated_by: user.id, updated_at: new Date().toISOString() });
  }
}
