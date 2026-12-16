// Función «asistente-ia» (Supabase Edge Function) · Sistema de Nómina VIESFRUT
// Recibe la conversación del asistente desde el sistema, comprueba que el usuario
// tenga una sesión válida de la base y la reenvía a la API de Claude con la clave
// guardada como secreto (ANTHROPIC_API_KEY). La clave nunca llega al navegador.
// Los datos de nómina los calcula el navegador con las herramientas del sistema;
// esta función solo transporta mensajes.

const ORIGENES = ["https://viesfrut-frutesca.github.io"];
const MODELO = Deno.env.get("IA_MODELO") || "claude-sonnet-5-5";

function cors(origin: string | null) {
  const ok = origin && (ORIGENES.includes(origin) || origin.startsWith("http://localhost"));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ORIGENES[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (o: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(o), { status, headers: { ...h, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, h);

  // 1) sesión del sistema (mismo usuario y contraseña de la nómina)
  const auth = req.headers.get("authorization") || "";
  const u = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") || req.headers.get("apikey") || "" },
  });
  if (!u.ok) return json({ error: "Sesión no válida", code: "sin_sesion" }, 401, h);

  // 2) clave de la IA
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "Falta el secreto ANTHROPIC_API_KEY", code: "sin_clave" }, 500, h);

  // 3) reenviar a Claude
  let b: { system?: string; messages?: unknown[]; tools?: unknown[] };
  try { b = await req.json(); } catch { return json({ error: "Solicitud inválida" }, 400, h); }
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 60) return json({ error: "Conversación inválida" }, 400, h);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELO, max_tokens: 2048, system: String(b.system || "").slice(0, 20000), messages: b.messages, tools: Array.isArray(b.tools) ? b.tools.slice(0, 30) : undefined }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: out?.error?.message || `Error de la IA (${r.status})`, code: r.status === 429 ? "rate_limited" : "ia" }, r.status === 429 ? 429 : 502, h);
  return json({ content: out.content, stop_reason: out.stop_reason, usage: out.usage }, 200, h);
});
