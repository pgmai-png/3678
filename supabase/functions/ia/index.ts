// 3678% · Edge Function «ia»
// Puntúa registros, genera misiones y redacta el informe semanal con Gemini (tier gratuito).
// La clave GEMINI_API_KEY vive solo aquí (secreto de Supabase). La XP la escriben funciones SQL
// (ia_award, ia_add_mission) que vuelven a acotar los valores: el modelo nunca decide más de lo permitido.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const DAILY_AI_CALLS = 25; // por persona y día: protege la cuota gratuita compartida
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const KEY = Deno.env.get("GEMINI_API_KEY") ?? "";

class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// ─── Gemini ────────────────────────────────────────────────────────────────────
// Orden de preferencia: GEMINI_MODEL si existe; luego los Flash-Lite y Flash estables más nuevos.
let modelCache: { at: number; list: string[] } | null = null;

async function candidateModels(): Promise<string[]> {
  const pinned = Deno.env.get("GEMINI_MODEL");
  if (modelCache && Date.now() - modelCache.at < 6 * 3600_000) return modelCache.list;
  let found: string[] = [];
  try {
    const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": KEY } });
    if (r.ok) {
      const data = await r.json();
      found = (data.models ?? [])
        .filter((m: { name: string; supportedGenerationMethods?: string[] }) =>
          (m.supportedGenerationMethods ?? []).includes("generateContent") &&
          /gemini-[\d.]+-flash/.test(m.name) && !/(image|tts|audio|live|thinking|embedding)/.test(m.name))
        .map((m: { name: string }) => m.name.replace(/^models\//, ""));
    }
  } catch { /* sin lista: se usa la fijada o la de reserva */ }
  const ver = (n: string) => parseFloat((n.match(/gemini-([\d.]+)/) ?? [])[1] ?? "0");
  const rank = (n: string) =>
    (n.includes("flash-lite") ? 0 : 10) + (/(preview|exp)/.test(n) ? 5 : 0) + (/-\d{3}$/.test(n) ? 1 : 0);
  found.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a));
  const list = [...new Set([...(pinned ? [pinned] : []), ...found, "gemini-flash-lite-latest", "gemini-flash-latest"])].slice(0, 5);
  modelCache = { at: Date.now(), list };
  return list;
}

async function askGemini(prompt: string): Promise<Record<string, unknown>> {
  if (!KEY) throw new HttpError(503, "ia_sin_configurar");
  let lastStatus = 0;
  for (const model of await candidateModels()) {
    const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json", maxOutputTokens: 1200 },
      }),
    });
    lastStatus = r.status;
    // 404: el modelo ya no existe · 429: sin cuota en ese modelo · 5xx: caído → probar el siguiente
    if (r.status === 404 || r.status === 429 || r.status >= 500) continue;
    if (!r.ok) throw new HttpError(502, "ia_error");
    const data = await r.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    const a = text.indexOf("{"), b = text.lastIndexOf("}");
    if (a < 0 || b <= a) throw new HttpError(502, "ia_formato");
    try { return JSON.parse(text.slice(a, b + 1)); } catch { throw new HttpError(502, "ia_formato"); }
  }
  throw new HttpError(lastStatus === 429 ? 429 : 502, lastStatus === 429 ? "ia_sin_cuota" : "ia_error");
}

// ─── Utilidades ───────────────────────────────────────────────────────────────
const cut = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const madridToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const daysAgo = (n: number) => {
  const d = new Date(madridToday() + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const STYLE = "Escribe en español de España, cercano y directo, honesto: no halagues sin motivo y señala lo que falta. " +
  "No uses emojis. Responde SOLO con JSON válido, sin markdown.";

// ─── Acciones ─────────────────────────────────────────────────────────────────
// deno-lint-ignore no-explicit-any
type Db = any;

async function registro(db: Db, uid: string, text: string) {
  text = cut(text, 600).trim();
  if (text.length < 3) throw new HttpError(400, "texto_corto");
  const [{ data: areas }, { data: recent }, { data: prof }] = await Promise.all([
    db.from("areas").select("id,name,goal,context").eq("user_id", uid).order("position"),
    db.from("entries").select("area_id,text,xp,day").eq("user_id", uid).order("created_at", { ascending: false }).limit(8),
    db.from("profiles").select("day_goal").eq("id", uid).single(),
  ]);
  if (!areas?.length) throw new HttpError(400, "sin_ambitos");
  const names: Record<string, string> = Object.fromEntries(areas.map((a: { id: string; name: string }) => [a.id, a.name]));
  const prompt =
    `Eres el motor de puntuación de 3678%, una app de progreso personal: mejorar un 1% cada día. Hoy es ${madridToday()}.\n` +
    `Mínimo diario del usuario: ${prof?.day_goal ?? 40} XP.\n` +
    `ÁMBITOS: ${JSON.stringify(areas.map((a: Record<string, string>) => ({ id: a.id, nombre: a.name, objetivo: a.goal, contexto: a.context })))}\n` +
    `ÚLTIMOS REGISTROS: ${JSON.stringify((recent ?? []).map((r: Record<string, unknown>) => ({ ambito: names[r.area_id as string] ?? "?", texto: r.text, xp: r.xp, dia: r.day })))}\n` +
    `NUEVO REGISTRO: """${text}"""\n\n` +
    "Tarea: asigna el registro a uno o varios ámbitos (solo ids de la lista). Para cada uno, XP entero de 5 a 50 según esfuerzo y tiempo reales: " +
    "5 un gesto mínimo, 15 unos 30-45 minutos, 25 una sesión sólida de 1-2 h, 40-50 algo excepcional. No infles. " +
    "Si el texto es vago, puntúa bajo. Si no encaja en ningún ámbito o no describe algo hecho, devuelve entries vacío y explica en nota cómo reformularlo. " +
    "Añade feedback (máx. 2 frases) y mejora concreta (1-2 frases) para ese ámbito, según su objetivo y los registros previos.\n" +
    STYLE + '\nEsquema: {"entries":[{"areaId":"","xp":0,"feedback":"","mejora":""}],"nota":""}';
  const out = await askGemini(prompt);
  const items: unknown[] = [];
  const seen = new Set<string>();
  let capped = false;
  for (const e of (Array.isArray(out.entries) ? out.entries : []) as Record<string, unknown>[]) {
    const areaId = String(e?.areaId ?? "");
    if (!names[areaId] || seen.has(areaId)) continue;
    seen.add(areaId);
    const { data, error } = await db.rpc("ia_award", {
      p_uid: uid, p_area: areaId, p_text: text, p_xp: clamp(Math.round(Number(e.xp) || 5), 5, 50),
      p_fb: cut(e.feedback, 400), p_tip: cut(e.mejora, 400),
    });
    if (error) { if (String(error.message).includes("tope_diario")) { capped = true; break; } throw new HttpError(500, "bd_error"); }
    items.push({ id: data.id, areaId, xp: data.xp, feedback: data.feedback, tip: data.tip });
  }
  return { items, nota: items.length ? "" : capped ? "tope_diario" : cut(out.nota, 400) };
}

async function misiones(db: Db, uid: string, areaId: string) {
  const { data: area } = await db.from("areas").select("id,name,goal,context").eq("id", areaId).eq("user_id", uid).single();
  if (!area) throw new HttpError(400, "ambito_invalido");
  const [{ data: recent }, { data: active }] = await Promise.all([
    db.from("entries").select("text,xp,day").eq("user_id", uid).eq("area_id", areaId).order("created_at", { ascending: false }).limit(10),
    db.from("missions").select("title").eq("user_id", uid).eq("status", "activa").gte("expires_on", madridToday()),
  ]);
  const prompt =
    `Eres el motor de misiones de 3678%, una app de progreso personal. Hoy es ${madridToday()}.\n` +
    `ÁMBITO: ${JSON.stringify({ nombre: area.name, objetivo: area.goal, contexto: area.context })}\n` +
    `ÚLTIMOS REGISTROS DEL ÁMBITO: ${JSON.stringify(recent ?? [])}\n` +
    `MISIONES ACTIVAS (no las repitas): ${JSON.stringify((active ?? []).map((m: { title: string }) => m.title))}\n\n` +
    "Propón exactamente 3 misiones concretas, medibles y realistas, adaptadas al objetivo, al contexto y al historial: " +
    'una "diaria" (se hace hoy, XP 5-20), una "semanal" (7 días, XP 20-50) y un "reto" (30 días, más ambicioso, XP 50-100). ' +
    "Título de máximo 70 caracteres; el detalle dice en 1-2 frases cuándo se da por cumplida.\n" +
    STYLE + '\nEsquema: {"misiones":[{"tipo":"diaria","titulo":"","detalle":"","xp":0}]}';
  const out = await askGemini(prompt);
  const added: unknown[] = [];
  for (const m of ((Array.isArray(out.misiones) ? out.misiones : []) as Record<string, unknown>[]).slice(0, 3)) {
    if (!m?.titulo || !["diaria", "semanal", "reto"].includes(String(m.tipo))) continue;
    const { data, error } = await db.rpc("ia_add_mission", {
      p_uid: uid, p_area: areaId, p_kind: m.tipo, p_title: cut(m.titulo, 120), p_detail: cut(m.detalle, 400), p_xp: Math.round(Number(m.xp) || 0),
    });
    if (error) { if (String(error.message).includes("demasiadas_misiones")) break; throw new HttpError(500, "bd_error"); }
    added.push(data);
  }
  if (!added.length) throw new HttpError(409, "demasiadas_misiones");
  return { missions: added };
}

async function informe(db: Db, uid: string) {
  const from = daysAgo(13);
  const [{ data: areas }, { data: entries }, { data: prof }] = await Promise.all([
    db.from("areas").select("id,name,goal").eq("user_id", uid).order("position"),
    db.from("entries").select("area_id,kind,text,xp,day").eq("user_id", uid).gte("day", from).order("created_at"),
    db.from("profiles").select("day_goal").eq("id", uid).single(),
  ]);
  if (!areas?.length) throw new HttpError(400, "sin_ambitos");
  const week = daysAgo(6);
  const stats = areas.map((a: Record<string, string>) => {
    const mine = (entries ?? []).filter((e: Record<string, unknown>) => e.area_id === a.id);
    const sum = (list: Record<string, unknown>[]) => list.reduce((s, e) => s + Number(e.xp), 0);
    const last = mine.length ? mine[mine.length - 1].day : null;
    return {
      id: a.id, nombre: a.name, objetivo: a.goal,
      xpEstaSemana: sum(mine.filter((e: Record<string, unknown>) => String(e.day) >= week)),
      xpSemanaAnterior: sum(mine.filter((e: Record<string, unknown>) => String(e.day) < week)),
      ultimoDia: last,
    };
  });
  const byDay: Record<string, number> = {};
  for (const e of entries ?? []) byDay[e.day] = (byDay[e.day] ?? 0) + e.xp;
  const goal = prof?.day_goal ?? 40;
  const daysMet = Object.entries(byDay).filter(([d, x]) => d >= week && x >= goal).length;
  const prompt =
    `Eres el analista de 3678%. Hoy es ${madridToday()}. Mínimo diario: ${goal} XP. Días cumplidos en los últimos 7: ${daysMet}.\n` +
    `ÁMBITOS (últimas 2 semanas): ${JSON.stringify(stats)}\n` +
    `REGISTROS RECIENTES: ${JSON.stringify((entries ?? []).slice(-15).map((e: Record<string, unknown>) => ({ ambito: stats.find((s: { id: string }) => s.id === e.area_id)?.nombre, texto: e.text, xp: e.xp, dia: e.day })))}\n\n` +
    "Analiza la semana. Detecta el ámbito más descuidado frente a su objetivo (sin registros cuenta como descuidado). " +
    "Resume en 2-3 frases con datos concretos, da hasta 3 prioridades con una acción concreta cada una y un foco para la próxima semana en una frase.\n" +
    STYLE + '\nEsquema: {"descuidado":{"areaId":"","motivo":""},"resumen":"","prioridades":[{"areaId":"","accion":""}],"foco":""}';
  const out = await askGemini(prompt);
  const ids = new Set(areas.map((a: { id: string }) => a.id));
  const d = out.descuidado as Record<string, unknown> | undefined;
  const data = {
    descuidadoId: d && ids.has(String(d.areaId)) ? String(d.areaId) : "",
    motivo: cut(d?.motivo, 300),
    resumen: cut(out.resumen, 600),
    prioridades: ((Array.isArray(out.prioridades) ? out.prioridades : []) as Record<string, unknown>[])
      .filter((p) => ids.has(String(p?.areaId))).slice(0, 3)
      .map((p) => ({ areaId: String(p.areaId), accion: cut(p.accion, 300) })),
    foco: cut(out.foco, 300),
    diasCumplidos: daysMet,
  };
  const { data: row, error } = await db.from("analyses").insert({ user_id: uid, data }).select().single();
  if (error) throw new HttpError(500, "bd_error");
  return { analysis: row };
}

// ─── Entrada ──────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) throw new HttpError(401, "sin_sesion");
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    if (!["registro", "misiones", "informe"].includes(action)) throw new HttpError(400, "accion");

    const { data: ok, error } = await admin.rpc("ai_take", { p_uid: user.id, p_max: DAILY_AI_CALLS });
    if (error) throw new HttpError(500, "bd_error");
    if (!ok) throw new HttpError(429, "limite_diario_ia");

    if (action === "registro") return json(await registro(admin, user.id, String(body.text ?? "")));
    if (action === "misiones") return json(await misiones(admin, user.id, String(body.area_id ?? "")));
    return json(await informe(admin, user.id));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: "interno" }, 500);
  }
});
