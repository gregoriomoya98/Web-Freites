// Función pública: recibe el formulario de Atención Ciudadana, verifica Cloudflare Turnstile,
// aplica límite por IP y guarda la solicitud en solicitudes_ciudadanas.
// Variables requeridas (Project Settings → Edge Functions → Secrets):
//   TURNSTILE_SECRET_KEY   clave secreta de Cloudflare Turnstile
//   ALLOWED_ORIGINS        orígenes permitidos separados por coma (ej. https://tudominio.com)
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY las inyecta Supabase automáticamente.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENES = (Deno.env.get("ALLOWED_ORIGINS") ?? "*").split(",").map((o) => o.trim());
const LIMITE_IP_POR_HORA = 5;
const PARROQUIAS = ["Cantaura", "Libertador", "Santa Rosa", "Urica"];

function cabeceras(origin: string | null): Record<string, string> {
  const permitido = ORIGENES.includes("*") ? "*" : (origin && ORIGENES.includes(origin) ? origin : ORIGENES[0]);
  return {
    "Access-Control-Allow-Origin": permitido,
    "Access-Control-Allow-Headers": "content-type, apikey, authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function respuesta(cuerpo: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...cabeceras(origin), "Content-Type": "application/json" },
  });
}

function validar(d: Record<string, unknown>): string | null {
  const texto = (v: unknown) => String(v ?? "").trim();
  const largo = (campo: string, min: number, max: number, etiqueta: string) => {
    const n = texto(d[campo]).length;
    return n < min || n > max ? `${etiqueta}: debe tener entre ${min} y ${max} caracteres.` : null;
  };
  return (
    largo("nombre", 3, 120, "Nombre y Apellido") ??
    largo("cedula", 5, 20, "Cédula de Identidad") ??
    largo("telefono", 7, 20, "Teléfono de Contacto") ??
    largo("mensaje", 10, 2000, "Descripción de la Solicitud") ??
    (PARROQUIAS.includes(texto(d.parroquia)) ? null : "Selecciona una parroquia válida.") ??
    (Number.isInteger(d.tipo_solicitud_id) && (d.tipo_solicitud_id as number) >= 1 && (d.tipo_solicitud_id as number) <= 4
      ? null : "Selecciona un tipo de requerimiento válido.")
  );
}

async function sha256(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") return new Response(null, { headers: cabeceras(origin) });
  if (req.method !== "POST") return respuesta({ message: "Método no permitido." }, 405, origin);

  let d: Record<string, unknown>;
  try {
    d = await req.json();
  } catch {
    return respuesta({ message: "Solicitud inválida." }, 400, origin);
  }

  // Campo trampa: si un robot lo llena, se responde como si se hubiera guardado
  if (d.bot_field) return respuesta({ ok: true }, 201, origin);

  const error = validar(d);
  if (error) return respuesta({ message: error }, 400, origin);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida";

  // 1) Verificar Turnstile en el servidor
  const verificacion = new FormData();
  verificacion.append("secret", Deno.env.get("TURNSTILE_SECRET_KEY") ?? "");
  verificacion.append("response", String(d.turnstile ?? ""));
  verificacion.append("remoteip", ip);
  const resultado = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: verificacion,
  })).json();
  if (!resultado.success) {
    return respuesta({ message: "La verificación de seguridad no fue válida. Recarga la página e intenta de nuevo." }, 403, origin);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 2) Límite por IP (se guarda solo el hash de la IP)
  const ipHash = await sha256(ip);
  const hace1Hora = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase
    .from("envios_por_ip")
    .select("*", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("creado_en", hace1Hora);
  if ((count ?? 0) >= LIMITE_IP_POR_HORA) {
    return respuesta({ message: "Demasiadas solicitudes desde tu conexión. Intenta más tarde." }, 429, origin);
  }

  // 3) Guardar la solicitud (los límites por teléfono, cédula y total están en la base)
  const { error: errorInsert } = await supabase.from("solicitudes_ciudadanas").insert({
    nombre: String(d.nombre).trim(),
    cedula: String(d.cedula).trim(),
    telefono: String(d.telefono).trim(),
    parroquia: String(d.parroquia).trim(),
    tipo_solicitud_id: d.tipo_solicitud_id,
    mensaje: String(d.mensaje).trim(),
  });
  if (errorInsert) {
    if (errorInsert.code === "P0001") return respuesta({ message: errorInsert.message }, 429, origin);
    return respuesta({ message: "No se pudo guardar la solicitud. Intenta nuevamente más tarde." }, 500, origin);
  }

  await supabase.from("envios_por_ip").insert({ ip_hash: ipHash });
  return respuesta({ ok: true }, 201, origin);
});
