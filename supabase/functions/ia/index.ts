// 3678% · Edge Function «ia»
// Puntúa registros, genera misiones y redacta el informe semanal con IA gratuita.
// Prueba los proveedores en cadena (por defecto Groq → Gemini → OpenRouter :free → DeepSeek) y usa los que
// tengan clave configurada. Las claves viven solo aquí, como secretos de Supabase. La XP la escriben funciones
// SQL (ia_award, ia_add_mission) que vuelven a acotar los valores: el modelo nunca decide más de lo permitido.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const FREE_AI_CALLS = 4;  // Free suficiente para uso diario; Pro sube a 30/día
const PRO_AI_CALLS = 30;  // 3678% Pro
const DISCOVER_TIMEOUT_MS = 6000;
const CALL_TIMEOUT_MS = 16000;
const AI_DEADLINE_MS = 35000; // corta antes que el timeout de 45s del cliente
const env = (k: string) => Deno.env.get(k) ?? "";
const fetchWithTimeout = (url: string, init: RequestInit, ms: number) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(ms) });

class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// ─── Proveedores ───────────────────────────────────────────────────────────────
// Cada uno sabe listar sus modelos y llamar a uno. Los nombres de modelo cambian a menudo, por eso se
// descubren en vivo (caché de 6 h) y se ordenan por preferencia. <PROVEEDOR>_MODEL fija uno concreto.
type Provider = {
  id: string;
  models: () => Promise<string[]>;
  call: (model: string, prompt: string) => Promise<Response>;
  // deno-lint-ignore no-explicit-any
  text: (data: any) => string;
};
// Fallo de un modelo (cuota, retirado, caído) → siguiente modelo; clave rechazada → siguiente proveedor
class SkipModel extends Error {}
class SkipProvider extends Error {}

const cache = new Map<string, { at: number; list: string[] }>();
async function discover(id: string, pinned: string, fetchList: () => Promise<string[]>, rank: (m: string) => number, fallback: string[]) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.list;
  let found: string[] = [];
  try { found = (await fetchList()).filter((m) => rank(m) < 100); } catch { /* sin lista: reserva */ }
  found.sort((a, b) => rank(a) - rank(b));
  const list = [...new Set([...(pinned ? [pinned] : []), ...found, ...fallback])].slice(0, 3);
  cache.set(id, { at: Date.now(), list });
  return list;
}
// Patrones en orden de preferencia: el índice del primero que encaja es el rango (100 = descartado)
const byPatterns = (prefer: RegExp[], exclude: RegExp) => (m: string) => {
  if (exclude.test(m)) return 100;
  const i = prefer.findIndex((p) => p.test(m));
  return i < 0 ? 100 : i;
};

// Formato compatible con OpenAI (Groq, OpenRouter, DeepSeek)
function openAICompat(id: string, base: string, key: string, opts: {
  pinned: string; rank: (m: string) => number; fallback: string[]; extraHeaders?: Record<string, string>;
}): Provider {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...(opts.extraHeaders ?? {}) };
  return {
    id,
    models: () => discover(id, opts.pinned, async () => {
      const r = await fetchWithTimeout(base + "/models", { headers }, DISCOVER_TIMEOUT_MS);
      if (!r.ok) return [];
      const d = await r.json();
      return (d.data ?? []).map((m: { id: string }) => m.id);
    }, opts.rank, opts.fallback),
    call: (model, prompt) => fetchWithTimeout(base + "/chat/completions", {
      method: "POST", headers,
      body: JSON.stringify({
        model, temperature: 0.4, max_tokens: 2000, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Respondes siempre con un único objeto JSON válido, sin texto alrededor." },
          { role: "user", content: prompt },
        ],
      }),
    }, CALL_TIMEOUT_MS),
    text: (d) => d?.choices?.[0]?.message?.content ?? "",
  };
}

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const geminiVer = (n: string) => parseFloat((n.match(/gemini-([\d.]+)/) ?? [])[1] ?? "0");
function gemini(key: string): Provider {
  return {
    id: "gemini",
    models: () => discover("gemini", env("GEMINI_MODEL"), async () => {
      const r = await fetchWithTimeout(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": key } }, DISCOVER_TIMEOUT_MS);
      if (!r.ok) return [];
      const d = await r.json();
      return (d.models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
        .map((m: { name: string }) => m.name.replace(/^models\//, ""))
        .sort((a: string, b: string) => geminiVer(b) - geminiVer(a)); // más nuevo primero (sort es estable)
    }, byPatterns([/flash-lite(?!.*(preview|exp))/, /flash(?!.*(preview|exp))/, /flash-lite/, /flash/],
      /(image|tts|audio|live|thinking|embedding|vision)/), ["gemini-flash-lite-latest", "gemini-flash-latest"]),
    call: (model, prompt) => fetchWithTimeout(`${GEMINI}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json", maxOutputTokens: 700, thinkingConfig: { thinkingBudget: 0 } },
      }),
    }, CALL_TIMEOUT_MS),
    text: (d) => d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "",
  };
}

function providers(): Provider[] {
  const all: Record<string, () => Provider | null> = {
    groq: () => env("GROQ_API_KEY") ? openAICompat("groq", "https://api.groq.com/openai/v1", env("GROQ_API_KEY"), {
      pinned: env("GROQ_MODEL"),
      rank: byPatterns([/gpt-oss-120b/, /llama-3\.3-70b/, /llama-4-maverick/, /qwen.*32b/, /llama-4-scout/, /gpt-oss-20b/, /llama-3\.1-8b/],
        /(whisper|tts|guard|embed|vision|audio|compound)/),
      fallback: ["openai/gpt-oss-120b", "llama-3.3-70b-versatile"],
    }) : null,
    gemini: () => env("GEMINI_API_KEY") ? gemini(env("GEMINI_API_KEY")) : null,
    openrouter: () => env("OPENROUTER_API_KEY") ? openAICompat("openrouter", "https://openrouter.ai/api/v1", env("OPENROUTER_API_KEY"), {
      pinned: env("OPENROUTER_MODEL"),
      // Solo modelos gratuitos (:free), con DeepSeek primero
      rank: (m) => !m.endsWith(":free") ? 100 : /deepseek/.test(m) ? (/r1|reason/.test(m) ? 1 : 0) : /(llama|qwen|gemma|mistral|gpt-oss)/.test(m) ? 2 : 3,
      fallback: [],
      extraHeaders: { "X-Title": "3678%" },
    }) : null,
    // De pago (muy barato): solo se usa si algún día se configura DEEPSEEK_API_KEY
    deepseek: () => env("DEEPSEEK_API_KEY") ? openAICompat("deepseek", "https://api.deepseek.com", env("DEEPSEEK_API_KEY"), {
      pinned: env("DEEPSEEK_MODEL"), rank: (m) => m === "deepseek-chat" ? 0 : 100, fallback: ["deepseek-chat"],
    }) : null,
  };
  const order = (env("AI_ORDER") || "groq,gemini,openrouter,deepseek").split(",").map((s) => s.trim());
  return order.map((k) => all[k]?.() ?? null).filter((p): p is Provider => !!p);
}

function parseJSON(raw: string): Record<string, unknown> {
  // Algunos modelos de razonamiento devuelven <think>…</think> o bloques ``` alrededor del JSON
  const text = raw.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "");
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new SkipModel("formato");
  try { return JSON.parse(text.slice(a, b + 1)); } catch { throw new SkipModel("formato"); }
}

async function tryModel(p: Provider, model: string, prompt: string) {
  const r = await p.call(model, prompt);
  if (r.status === 401 || r.status === 403) throw new SkipProvider(`${p.id}: clave rechazada`);
  if (r.status === 429 || r.status === 402) throw new SkipModel("cuota");
  if (!r.ok) throw new SkipModel(`${r.status} ${(await r.text()).slice(0, 160)}`);
  return parseJSON(p.text(await r.json()));
}

async function askAI(prompt: string): Promise<Record<string, unknown>> {
  const list = providers();
  if (!list.length) throw new HttpError(503, "ia_sin_configurar");
  const deadline = Date.now() + AI_DEADLINE_MS;
  let quota = 0, other = 0;
  for (const p of list) {
    if (Date.now() >= deadline) break;
    try {
      for (const model of await p.models()) {
        if (Date.now() >= deadline) break;
        try { return await tryModel(p, model, prompt); }
        catch (e) {
          if (e instanceof SkipProvider) throw e;
          if ((e as Error).message === "cuota") quota++; else other++;
          console.warn(`[ia] ${p.id}/${model} falló: ${(e as Error).message}`);
        }
      }
    } catch (e) { other++; console.warn(`[ia] ${(e as Error).message}`); }
  }
  throw quota && !other ? new HttpError(429, "ia_sin_cuota") : new HttpError(502, "ia_error");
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

async function registro(db: Db, uid: string, text: string, reqId = "") {
  text = cut(text, 600).trim();
  if (text.length < 3) throw new HttpError(400, "texto_corto");
  const cleanReq = cut(reqId, 64).trim();
  if (cleanReq) {
    const { data: dup } = await db.from("entries").select("id,area_id,xp,feedback,tip").eq("user_id", uid).eq("req_id", cleanReq);
    if (dup?.length) {
      return { items: dup.map((d: Record<string, unknown>) => ({ id: d.id, areaId: d.area_id, xp: d.xp, feedback: d.feedback, tip: d.tip })), nota: "" };
    }
  }
  const [{ data: areas }, { data: recent }, { data: prof }] = await Promise.all([
    db.from("areas").select("id,name,goal,context").eq("user_id", uid).order("position"),
    db.from("entries").select("area_id,text,xp,day").eq("user_id", uid).order("created_at", { ascending: false }).limit(8),
    db.from("profiles").select("day_goal").eq("id", uid).single(),
  ]);
  if (!areas?.length) throw new HttpError(400, "sin_ambitos");
  const names: Record<string, string> = Object.fromEntries(areas.map((a: { id: string; name: string }) => [a.id, a.name]));
  const prompt =
    `Eres el motor de puntuación de 3678%, una app de progreso personal: mejorar un 1% cada día. Hoy es ${madridToday()}.\n` +
    `Mínimo diario del usuario: ${prof?.day_goal ?? 50} XP.\n` +
    `ÁMBITOS: ${JSON.stringify(areas.map((a: Record<string, string>) => ({ id: a.id, nombre: a.name, objetivo: a.goal, contexto: a.context })))}\n` +
    `ÚLTIMOS REGISTROS: ${JSON.stringify((recent ?? []).map((r: Record<string, unknown>) => ({ ambito: names[r.area_id as string] ?? "?", texto: r.text, xp: r.xp, dia: r.day })))}\n` +
    `NUEVO REGISTRO: ${JSON.stringify(text)}\n\n` +
    "Tarea: asigna el registro a 1 o 2 ámbitos como máximo (solo ids de la lista). Para cada uno, XP entero de 5 a 50 según esfuerzo y tiempo reales: " +
    "5 un gesto mínimo, 15 unos 30-45 minutos, 25 una sesión sólida de 1-2 h, 40-50 algo excepcional. No infles. " +
    "Si el texto es vago, puntúa bajo. Si no encaja en ningún ámbito o no describe algo hecho, devuelve entries vacío y explica en nota cómo reformularlo. " +
    "Añade feedback (máx. 2 frases) y mejora concreta (1-2 frases) para ese ámbito, según su objetivo y los registros previos.\n" +
    STYLE + '\nEsquema: {"entries":[{"areaId":"","xp":0,"feedback":"","mejora":""}],"nota":""}';
  const out = await askAI(prompt);
  const items: unknown[] = [];
  const seen = new Set<string>();
  let capped = false;
  let budget = 60; // tope total por envío para evitar inflado multi-habilidad
  for (const e of (Array.isArray(out.entries) ? out.entries : []) as Record<string, unknown>[]) {
    const areaId = String(e?.areaId ?? "");
    if (!names[areaId] || seen.has(areaId) || seen.size >= 2 || budget < 5) continue;
    seen.add(areaId);
    const reqXp = clamp(Math.round(Number(e.xp) || 5), 5, Math.min(50, budget));
    const { data, error } = await db.rpc("ia_award", {
      p_uid: uid, p_area: areaId, p_text: text, p_xp: reqXp,
      p_fb: cut(e.feedback, 400), p_tip: cut(e.mejora, 400),
    });
    if (error) { if (String(error.message).includes("tope_diario")) { capped = true; break; } throw new HttpError(500, "bd_error"); }
    if (cleanReq && data?.id) await db.from("entries").update({ req_id: cleanReq }).eq("id", data.id);
    budget -= Number(data.xp) || reqXp;
    items.push({ id: data.id, areaId, xp: data.xp, feedback: data.feedback, tip: data.tip });
  }
  return { items, nota: items.length ? "" : capped ? "tope_diario" : cut(out.nota, 400) };
}

async function misiones(db: Db, uid: string, areaId: string, category = "") {
  const { data: area } = await db.from("areas").select("id,name,goal,context,categories").eq("id", areaId).eq("user_id", uid).single();
  if (!area) throw new HttpError(400, "ambito_invalido");
  const cat = cut(category, 30).trim();
  const cats: string[] = Array.isArray(area.categories) ? area.categories : [];
  const [{ data: recent }, { data: active }] = await Promise.all([
    db.from("entries").select("text,xp,day").eq("user_id", uid).eq("area_id", areaId).order("created_at", { ascending: false }).limit(10),
    db.from("missions").select("title").eq("user_id", uid).eq("status", "activa").gte("expires_on", madridToday()),
  ]);
  const catNote = cat
    ? `CATEGORÍA ELEGIDA: "${cat}" (las 3 misiones deben centrarse específicamente en esta categoría).\n`
    : cats.length ? `CATEGORÍAS DEL ÁMBITO (opcional): ${JSON.stringify(cats)}. Si encaja, asigna "categoria" a una de ellas (o "" si es general).\n` : "";
  const prompt =
    `Eres el motor de misiones de 3678%, una app de progreso personal. Hoy es ${madridToday()}.\n` +
    `ÁMBITO: ${JSON.stringify({ nombre: area.name, objetivo: area.goal, contexto: area.context })}\n` +
    catNote +
    `ÚLTIMOS REGISTROS DEL ÁMBITO: ${JSON.stringify(recent ?? [])}\n` +
    `MISIONES ACTIVAS (no las repitas): ${JSON.stringify((active ?? []).map((m: { title: string }) => m.title))}\n\n` +
    "Propón exactamente 3 misiones concretas, medibles y realistas, adaptadas al objetivo, al contexto y al historial: " +
    'una "diaria" (cada día, XP 5-20), una "semanal" (cada semana, XP 20-50) y una "mensual" (cada mes, más ambiciosa, XP 50-100). ' +
    "Título de máximo 70 caracteres; el detalle dice en 1-2 frases cuándo se da por cumplida.\n" +
    STYLE + '\nEsquema: {"misiones":[{"tipo":"diaria","titulo":"","detalle":"","xp":0,"categoria":""}]}';
  const out = await askAI(prompt);
  const added: unknown[] = [];
  for (const m of ((Array.isArray(out.misiones) ? out.misiones : []) as Record<string, unknown>[]).slice(0, 3)) {
    if (!m?.titulo || !["diaria", "semanal", "mensual", "reto"].includes(String(m.tipo))) continue;
    const rawCat = cut(m.categoria, 30).trim();
    const finalCat = cat || (cats.includes(rawCat) ? rawCat : "");
    const { data, error } = await db.rpc("ia_add_mission", {
      p_uid: uid, p_area: areaId, p_kind: m.tipo, p_title: cut(m.titulo, 120), p_detail: cut(m.detalle, 400), p_xp: Math.round(Number(m.xp) || 0), p_category: finalCat,
    });
    if (error) { if (String(error.message).includes("demasiadas_misiones")) break; throw new HttpError(500, "bd_error"); }
    added.push(data);
  }
  if (!added.length) throw new HttpError(409, "demasiadas_misiones");
  return { missions: added };
}

// Puntúa una misión creada por el usuario y la guarda con su XP justa según esfuerzo real
async function mision(db: Db, uid: string, areaId: string, kind: string, title: string, category = "", pledge = false) {
  if (!["diaria", "semanal", "mensual", "reto"].includes(kind)) throw new HttpError(400, "tipo_invalido");
  const cleanTitle = cut(title, 120).trim();
  if (cleanTitle.length < 2) throw new HttpError(400, "texto_corto");
  const { data: area } = await db.from("areas").select("id,name,goal,context").eq("id", areaId).eq("user_id", uid).single();
  if (!area) throw new HttpError(400, "ambito_invalido");
  const bounds: Record<string, [number, number]> = { diaria: [5, 20], semanal: [20, 50], mensual: [50, 100], reto: [50, 100] };
  const [lo, hi] = bounds[kind];
  const cat = cut(category, 30).trim();
  const prompt =
    `Eres el motor de puntuación de 3678%. Hoy es ${madridToday()}. El mínimo diario para sumar +1% es 50 XP (~1 hora de esfuerzo real).\n` +
    `HABILIDAD: ${JSON.stringify({ nombre: area.name, objetivo: area.goal, contexto: area.context })}\n` +
    (cat ? `CATEGORÍA: ${JSON.stringify(cat)}\n` : "") +
    `MISIÓN (${kind}, rango permitido ${lo}-${hi} XP): ${JSON.stringify(cleanTitle)}\n\n` +
    `Asigna un valor entero de XP entre ${lo} y ${hi} según el esfuerzo y tiempo reales que requiere cumplirla. ` +
    `No infles misiones triviales (si es algo mínimo, da ${lo}). ` +
    STYLE + '\nEsquema: {"xp":0,"motivo":""}';
  const out = await askAI(prompt);
  const xp = clamp(Math.round(Number(out.xp) || lo), lo, hi);
  const { data, error } = await db.rpc("ia_add_mission", {
    p_uid: uid, p_area: areaId, p_kind: kind, p_title: cleanTitle, p_detail: "", p_xp: xp, p_category: cat, p_pledge: !!pledge,
  });
  if (error) {
    if (String(error.message).includes("demasiadas_misiones")) throw new HttpError(409, "demasiadas_misiones");
    throw new HttpError(500, "bd_error");
  }
  return { mission: data, xp: data.xp, motivo: cut(out.motivo, 200) };
}

// Sugerencias de hábitos: no se guardan; el cliente crea los que la persona elija
async function habitos(db: Db, uid: string, areaId: string) {
  const { data: area } = await db.from("areas").select("id,name,goal,context").eq("id", areaId).eq("user_id", uid).single();
  if (!area) throw new HttpError(400, "ambito_invalido");
  const [{ data: current }, { data: recent }] = await Promise.all([
    db.from("habits").select("title,xp,days").eq("user_id", uid).eq("archived", false),
    db.from("entries").select("text,xp,day").eq("user_id", uid).eq("area_id", areaId).order("created_at", { ascending: false }).limit(8),
  ]);
  const prompt =
    `Eres el diseñador de hábitos de 3678%, una app para mejorar un 1% cada día. Hoy es ${madridToday()}.\n` +
    `ÁMBITO: ${JSON.stringify({ nombre: area.name, objetivo: area.goal, contexto: area.context })}\n` +
    `HÁBITOS QUE YA TIENE (no los repitas): ${JSON.stringify((current ?? []).map((h: { title: string }) => h.title))}\n` +
    `ÚLTIMOS REGISTROS DEL ÁMBITO: ${JSON.stringify(recent ?? [])}\n\n` +
    "Propón exactamente 3 hábitos pequeños, concretos y repetibles que acerquen al objetivo. Cada uno: título de máximo 50 caracteres " +
    "que empiece por un verbo, XP de 5 a 40 según el esfuerzo (5 = 5 minutos, 15 = media hora, 25-40 = una hora o más), " +
    "dias = lista de días de la semana en que tiene sentido hacerlo (1 = lunes … 7 = domingo; los 7 si es diario) y un motivo de una frase.\n" +
    STYLE + '\nEsquema: {"habitos":[{"titulo":"","xp":0,"dias":[1,2,3,4,5,6,7],"motivo":""}]}';
  const out = await askAI(prompt);
  const list = ((Array.isArray(out.habitos) ? out.habitos : []) as Record<string, unknown>[])
    .filter((x) => x?.titulo).slice(0, 3).map((x) => {
      const dias = (Array.isArray(x.dias) ? x.dias : []).map(Number).filter((d) => d >= 1 && d <= 7);
      const mask = dias.length ? dias.reduce((m, d) => m | (1 << (d - 1)), 0) : 127;
      return { title: cut(x.titulo, 60), xp: clamp(Math.round(Number(x.xp) / 5) * 5 || 15, 5, 40), days: mask, why: cut(x.motivo, 200) };
    });
  if (!list.length) throw new HttpError(502, "ia_formato");
  return { habits: list };
}

// Puntúa un hábito creado o editado por el usuario (5–40 XP según esfuerzo real)
async function habito(db: Db, uid: string, areaId: string, title: string) {
  const cleanTitle = cut(title, 60).trim();
  if (cleanTitle.length < 2) throw new HttpError(400, "texto_corto");
  const { data: area } = await db.from("areas").select("id,name,goal,context").eq("id", areaId).eq("user_id", uid).single();
  if (!area) throw new HttpError(400, "ambito_invalido");
  const prompt =
    `Eres el motor de puntuación de 3678%. El mínimo diario para sumar +1% es 50 XP (~1 hora de esfuerzo real).\n` +
    `HABILIDAD: ${JSON.stringify({ nombre: area.name, objetivo: area.goal, contexto: area.context })}\n` +
    `HÁBITO DIARIO/SEMANAL: ${JSON.stringify(cleanTitle)}\n\n` +
    "Asigna una XP entera de 5 a 40 (múltiplo de 5 si encaja) según el esfuerzo real cada día que se haga: " +
    "5 = gesto mínimo (5 min), 10-15 = 15-30 min, 20-25 = 45-60 min, 30-40 = sesión exigente de más de 1 h. No infles.\n" +
    STYLE + '\nEsquema: {"xp":0,"motivo":""}';
  const out = await askAI(prompt);
  const xp = clamp(Math.round(Number(out.xp) || 10), 5, 40);
  return { xp, motivo: cut(out.motivo, 200) };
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
  const out = await askAI(prompt);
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
    if (!["registro", "misiones", "mision", "informe", "habitos", "habito"].includes(action)) throw new HttpError(400, "accion");
    if (action === "registro" && cut(body.text, 600).trim().length < 3) throw new HttpError(400, "texto_corto");
    if ((action === "mision" || action === "habito") && cut(body.title, 120).trim().length < 2) throw new HttpError(400, "texto_corto");
    if ((action === "misiones" || action === "mision" || action === "habitos" || action === "habito") && !String(body.area_id ?? "").trim()) throw new HttpError(400, "ambito_invalido");

    // Cuota Free/Pro reservada ANTES de llamar a la IA (atómico en la BD): varias peticiones a la vez
    // no pueden pasarse del límite. Si la llamada falla, se devuelve la reserva con ai_refund.
    const { data: isPro } = await admin.rpc("is_pro", { p_uid: user.id });
    const cap = isPro ? PRO_AI_CALLS : FREE_AI_CALLS;
    if (action === "informe" && !isPro) throw new HttpError(403, "solo_pro");
    const { data: allowed, error: takeErr } = await admin.rpc("ai_take", { p_uid: user.id, p_max: cap });
    if (takeErr) throw new HttpError(500, "bd_error");
    if (!allowed) { await admin.rpc("ai_refund", { p_uid: user.id }); throw new HttpError(429, "limite_diario_ia"); }
    const refund = () => admin.rpc("ai_refund", { p_uid: user.id }).then(() => {}, () => {});

    let resPayload: unknown;
    try {
    if (action === "registro") resPayload = await registro(admin, user.id, String(body.text ?? ""), String(body.req_id ?? ""));
    else if (action === "misiones") resPayload = await misiones(admin, user.id, String(body.area_id ?? ""), String(body.category ?? ""));
    else if (action === "mision") resPayload = await mision(admin, user.id, String(body.area_id ?? ""), String(body.kind ?? "semanal"), String(body.title ?? ""), String(body.category ?? ""), !!body.pledge);
    else if (action === "habitos") resPayload = await habitos(admin, user.id, String(body.area_id ?? ""));
    else if (action === "habito") resPayload = await habito(admin, user.id, String(body.area_id ?? ""), String(body.title ?? ""));
    else resPayload = await informe(admin, user.id);
    } catch (e) { await refund(); throw e; }
    return json(resPayload);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: "interno" }, 500);
  }
});
