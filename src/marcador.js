// Código del botón "Llenar factura" que se guarda como marcador en el navegador de la computadora.
// Lee los datos que la app copió al abrir el portal y llena los campos que reconoce.
function llenarFactura() {
  const ejecutar = (txt) => {
    let d;
    try { d = JSON.parse(txt); } catch (e) { d = null; }
    if (!d || !d._misTickets) { alert("Primero abre el portal desde la app Mis Tickets (eso copia tus datos)."); return; }
    const fechaDMY = d.fecha ? d.fecha.split("-").reverse().join("/") : "";
    const reglas = [
      [/rfc(?!.*emisor)/, d.rfc],
      [/raz[oó]n|nombre.*(fiscal|cliente|receptor)|^nombre$|denominaci/, d.razon_social],
      [/c[oó]digo.?postal|^cp$|\bc\.?p\.?\b|postal|zip|domicilio.?fiscal/, d.codigo_postal],
      [/r[eé]gimen/, d.regimen_fiscal],
      [/uso/, d.uso_cfdi],
      [/correo|e-?mail|mail/, d.correo],
      [/folio|ticket|transacci|\btr\b|tr#|referencia|web.?id|n[uú]mero.?de.?venta|id.?venta/, d.folio],
      [/total|monto|importe/, d.total != null ? String(d.total) : ""],
      [/fecha/, d.fecha],
      [/tienda|sucursal|estaci[oó]n/, d.sucursal],
    ];
    for (const [k, v] of Object.entries(d.extra || {})) {
      const clave = k.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, ".?");
      reglas.unshift([new RegExp(clave), v]);
    }
    const textoDe = (el) => {
      const lab = (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) || el.closest("label");
      return [el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.getAttribute("formcontrolname"), lab && lab.textContent]
        .filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    };
    const poner = (el, valor) => {
      const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, valor);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.style.outline = "3px solid #14b8a6";
    };
    let n = 0;
    const campos = document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]), select, textarea");
    campos.forEach((el) => {
      if (el.disabled || el.readOnly || el.offsetParent === null) return;
      if (el.tagName !== "SELECT" && el.value) return;
      const t = textoDe(el);
      if (!t) return;
      const regla = reglas.find(([re, v]) => v && re.test(t));
      if (!regla) return;
      let valor = String(regla[1]);
      if (el.tagName === "SELECT") {
        const op = [...el.options].find((o) => o.value === valor || o.value.startsWith(valor) || o.text.trim().startsWith(valor) || o.text.toLowerCase().includes(valor.toLowerCase()));
        if (!op) return;
        valor = op.value;
      } else if (/fecha/.test(t) && el.type !== "date") valor = fechaDMY;
      poner(el, valor);
      n++;
    });
    alert(n ? "Mis Tickets llenó " + n + " campo(s). Revisa antes de enviar." : "No encontré campos que reconozca en esta página. Usa los botones de copiar de la app.");
  };
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(ejecutar).catch(() => ejecutar(prompt("Pega aquí los datos copiados desde Mis Tickets:") || ""));
  } else ejecutar(prompt("Pega aquí los datos copiados desde Mis Tickets:") || "");
}

export const MARCADOR = "javascript:(" + encodeURIComponent(llenarFactura.toString()) + ")()";
