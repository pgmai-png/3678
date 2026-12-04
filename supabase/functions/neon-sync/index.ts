// 3678% · Edge Function «neon-sync»
// Sincroniza KPIs diarios y eventos anonimizados (SHA-256, cero PII) hacia Neon Serverless Postgres.
// Si NEON_DATABASE_URL no está configurado, responde { configured: false } sin coste ni error.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { neon } from "npm:@neondatabase/serverless@0.10.4";

const env = (k: string) => Deno.env.get(k) ?? "";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256(txt: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt + env("SUPABASE_SERVICE_ROLE_KEY").slice(0, 12)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  const neonUrl = env("NEON_DATABASE_URL");
  if (!neonUrl) return json({ configured: false });

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: cronSec } = await admin.from("app_secrets").select("value").eq("name", "cron").maybeSingle();
  if (!cronSec?.value || req.headers.get("x-cron-secret") !== cronSec.value) {
    return json({ error: "no_permitido" }, 403);
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [{ count: totalUsers }, { data: subs }, { data: dauRows }, { data: aiRows }, { data: evRows }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("subscriptions").select("plan,status,price_cents,billing_interval").eq("plan", "pro"),
    admin.from("entries").select("user_id").eq("day", today),
    admin.from("ai_usage").select("n").eq("day", today),
    admin.from("events").select("user_id,name,day,props,created_at").eq("day", today).limit(500),
  ]);

  const activePro = (subs ?? []).filter((s) => s.status === "active");
  const trialingPro = (subs ?? []).filter((s) => s.status === "trialing");
  const mrr = activePro.reduce((acc, s) => acc + (s.billing_interval === "year" ? Math.round((s.price_cents ?? 0) / 12) : (s.price_cents ?? 0)), 0);
  const dau = new Set((dauRows ?? []).map((r) => r.user_id)).size;
  const aiCalls = (aiRows ?? []).reduce((a, r) => a + (r.n ?? 0), 0);

  const sql = neon(neonUrl);
  await sql`
    insert into public.kpi_daily (day, total_users, dau, active_pro, trialing_pro, mrr_cents_gross, ai_calls, synced_at)
    values (${today}::date, ${totalUsers ?? 0}, ${dau}, ${activePro.length}, ${trialingPro.length}, ${mrr}, ${aiCalls}, now())
    on conflict (day) do update set
      total_users = excluded.total_users, dau = excluded.dau, active_pro = excluded.active_pro,
      trialing_pro = excluded.trialing_pro, mrr_cents_gross = excluded.mrr_cents_gross,
      ai_calls = excluded.ai_calls, synced_at = now()
  `;

  let eventsSynced = 0;
  for (const e of evRows ?? []) {
    const h = await sha256(String(e.user_id || "anon"));
    await sql`
      insert into public.funnel_events_anon (user_hash, name, day, props, created_at)
      values (${h}, ${e.name}, ${e.day}::date, ${JSON.stringify(e.props ?? {})}::jsonb, ${e.created_at}::timestamptz)
    `;
    eventsSynced++;
  }
  return json({ configured: true, day: today, dau, activePro: activePro.length, mrr, eventsSynced });
});
