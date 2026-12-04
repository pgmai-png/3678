// 3678% · Edge Function «avisos»
// - action "clave":  devuelve la clave pública VAPID (la crea la primera vez y la guarda en app_secrets).
// - action "probar": envía un aviso de prueba a los dispositivos de quien llama (necesita sesión).
// - action "cron":   la llama pg_cron cada hora con la cabecera x-cron-secret. Avisa a quien tiene el
//                    recordatorio a esta hora (Madrid) y aún no ha llegado a su mínimo de hoy.
// Ninguna clave sale de la BD salvo la pública. verify_jwt = false porque el reloj no tiene sesión:
// cada acción comprueba su propio permiso.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SITE = "https://pgmai-png.github.io/3678/";
const CRON_CONCURRENCY = 8;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function secret(name: string): Promise<string | null> {
  const { data } = await admin.from("app_secrets").select("value").eq("name", name).maybeSingle();
  return data?.value ?? null;
}

// Claves VAPID: se generan una sola vez. Si dos llamadas coinciden, gana la primera que se guarda.
let vapid: { pub: string; priv: string } | null = null;
async function getVapid() {
  if (vapid) return vapid;
  let pub = await secret("vapid_public"), priv = await secret("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("app_secrets").upsert([{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }],
      { onConflict: "name", ignoreDuplicates: true });
    pub = await secret("vapid_public"); priv = await secret("vapid_private");
  }
  if (!pub || !priv) throw new Error("sin_claves");
  webpush.setVapidDetails(SITE, pub, priv);
  vapid = { pub, priv };
  return vapid;
}

type Sub = { endpoint: string; p256dh: string; auth: string };
async function send(subs: Sub[], payload: Record<string, unknown>) {
  await getVapid();
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload), { TTL: 3 * 3600, urgency: "normal" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // 404/410: el navegador ha retirado la suscripción → se borra
      if (code === 404 || code === 410) gone.push(s.endpoint);
      else console.warn("[avisos] fallo de envío", code, (e as Error).message);
    }
  }));
  if (gone.length) await admin.from("push_subs").delete().in("endpoint", gone);
  return { sent, removed: gone.length };
}

const madrid = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return Number(p.hour);
};

async function cron() {
  const hour = madrid();
  const { data, error } = await admin.rpc("reminder_targets", { p_hour: hour });
  if (error) throw error;
  const left = 24 - hour;
  const byUser = new Map<string, { subs: Sub[]; goal: number; xp: number }>();
  for (const r of data ?? []) {
    const u = byUser.get(r.user_id) ?? { subs: [], goal: r.goal, xp: r.xp };
    u.subs.push({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth });
    byUser.set(r.user_id, u);
  }
  let sent = 0, removed = 0;
  const users = [...byUser.values()];
  for (let i = 0; i < users.length; i += CRON_CONCURRENCY) {
    const batch = users.slice(i, i + CRON_CONCURRENCY);
    const results = await Promise.all(batch.map((u) => {
      const missing = u.goal - u.xp;
      const body = u.xp === 0
        ? `Hoy aún no has sumado nada. Con ${u.goal} XP tu índice sube un 1%.`
        : `Te faltan ${missing} XP para sumar el 1% de hoy.`;
      return send(u.subs, { title: `3678% · quedan ${left} h`, body, url: SITE, tag: "recordatorio" });
    }));
    for (const r of results) { sent += r.sent; removed += r.removed; }
  }
  return { hour, users: byUser.size, sent, removed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    if (action === "clave") return json({ key: (await getVapid()).pub });

    if (action === "cron") {
      const expected = await secret("cron");
      const provided = req.headers.get("x-cron-secret") ?? "";
      if (!expected || !timingSafeEqual(provided, expected)) return json({ error: "no_permitido" }, 403);
      return json(await cron());
    }

    if (action === "probar") {
      const auth = req.headers.get("Authorization") ?? "";
      const asUser = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
      const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
      if (!user) return json({ error: "sin_sesion" }, 401);
      const { data: subs } = await admin.from("push_subs").select("endpoint,p256dh,auth").eq("user_id", user.id);
      if (!subs?.length) return json({ error: "sin_dispositivos" }, 400);
      return json(await send(subs, { title: "3678% · prueba", body: "Así te llegará el recordatorio diario.", url: SITE, tag: "prueba" }));
    }

    if (action === "nudge") {
      const auth = req.headers.get("Authorization") ?? "";
      const asUser = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
      const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
      if (!user) return json({ error: "sin_sesion" }, 401);
      const leagueId = String(body.league_id ?? ""), toId = String(body.to_user ?? "");
      if (!leagueId || !toId) return json({ error: "datos" }, 400);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const { data: nudged } = await admin.from("league_nudges").select("id").eq("league_id", leagueId).eq("from_user", user.id).eq("to_user", toId).eq("day", today).maybeSingle();
      if (!nudged) return json({ error: "no_permitido" }, 403);
      const { data: prof } = await admin.from("profiles").select("username").eq("id", user.id).single();
      const { data: subs } = await admin.from("push_subs").select("endpoint,p256dh,auth").eq("user_id", toId);
      if (!subs?.length) return json({ sent: 0 });
      return json(await send(subs, {
        title: `${prof?.username ?? "Un rival"} te dio un toque`,
        body: "Aún estás a tiempo de sumar tu 1% de hoy en la liga.",
        url: SITE,
        tag: "nudge-" + leagueId,
      }));
    }

    if (action === "league_pulse") {
      const auth = req.headers.get("Authorization") ?? "";
      const asUser = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
      const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
      if (!user) return json({ error: "sin_sesion" }, 401);
      // La XP reciente y si ha cumplido hoy salen de la BD: el cliente ya no puede inventárselas
      const { data: facts } = await admin.rpc("league_pulse_facts", { p_actor: user.id });
      const f = Array.isArray(facts) ? facts[0] : facts;
      const xpAdded = Number(f?.recent_xp ?? 0);
      const justMet = Number(f?.today_xp ?? 0) >= Number(f?.goal ?? 50) && Number(f?.today_xp ?? 0) - xpAdded < Number(f?.goal ?? 50);
      if (!xpAdded && !justMet) return json({ sent: 0 });
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const { data: rows, error } = await admin.rpc("league_alert_targets", { p_actor: user.id, p_day: today });
      if (error) throw error;
      const grouped = new Map<string, { row: Record<string, unknown>; subs: Sub[] }>();
      for (const r of rows ?? []) {
        const k = `${r.user_id}:${r.league_id}`;
        const g = grouped.get(k) ?? { row: r, subs: [] };
        g.subs.push({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth });
        grouped.set(k, g);
      }
      let sent = 0;
      for (const { row, subs } of grouped.values()) {
        const actorXp = Number(row.actor_month_xp ?? 0);
        const targetXp = Number(row.target_month_xp ?? 0);
        const isOvertake = xpAdded > 0 && actorXp > targetXp && (actorXp - xpAdded) <= targetXp;
        const isMet1 = !isOvertake && justMet && !row.target_today_met;
        if (!isOvertake && !isMet1) continue;
        const kind = isOvertake ? "overtake" : "met1";
        const { data: logged } = await admin.from("league_push_log")
          .upsert(
            { user_id: row.user_id, league_id: row.league_id, actor_id: user.id, kind, day: today },
            { onConflict: "user_id,league_id,actor_id,kind,day", ignoreDuplicates: true },
          )
          .select("id");
        if (!logged?.length) continue;
        const actorName = String(row.actor_name ?? "Un rival");
        const leagueName = String(row.league_name ?? "tu liga");
        const payload = isOvertake
          ? {
              title: `¡${actorName} te acaba de adelantar!`,
              body: `Te ha pasado en «${leagueName}» (${actorXp} vs ${targetXp} XP). ¡Recupéralo hoy!`,
              url: SITE + "#liga",
              tag: "overtake-" + row.league_id,
            }
          : {
              title: `${actorName} ya sumó su 1% hoy`,
              body: `En «${leagueName}» ya van cumpliendo. ¿Vas a dejar pasar tu +1% de hoy?`,
              url: SITE,
              tag: "met1-" + row.league_id,
            };
        const res = await send(subs, payload);
        sent += res.sent;
      }
      return json({ sent });
    }

    return json({ error: "accion" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "interno" }, 500);
  }
});
