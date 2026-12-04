// 3678% · Edge Function «stripe»
// Web-to-App Checkout (evita el 15-30% de comisión de stores), Portal de cancelación en 1 clic,
// cancelación al borrar cuenta y Webhook verificado con HMAC-SHA256 e idempotencia.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SITE = "https://pgmai-png.github.io/3678/";
const env = (k: string) => Deno.env.get(k) ?? "";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function stripeApi(path: string, method = "GET", params?: URLSearchParams) {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("stripe_sin_configurar");
  const r = await fetch("https://api.stripe.com/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + key,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params ? params.toString() : undefined,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || "stripe_error");
  return d;
}

async function verifyStripeSig(payload: string, sigHeader: string, secret: string): Promise<boolean> {
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(sigHeader.split(",").map((kv) => kv.split("=")));
  const ts = parts.t, v1 = parts.v1;
  if (!ts || !v1 || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== v1.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
  return diff === 0;
}

// deno-lint-ignore no-explicit-any
async function syncSubFromStripe(admin: any, subId: string, fallbackUid?: string) {
  const sub = await stripeApi(`/subscriptions/${subId}`);
  const uid = String(sub.metadata?.user_id || fallbackUid || "");
  if (!uid) return;
  const item = sub.items?.data?.[0]?.price;
  const status = String(sub.status || "inactive");
  const isPro = status === "active" || status === "trialing";
  await admin.from("subscriptions").upsert({
    user_id: uid,
    plan: isPro ? "pro" : "free",
    status,
    provider: "stripe",
    customer_id: String(sub.customer || ""),
    subscription_id: String(sub.id || ""),
    price_cents: Number(item?.unit_amount || 0),
    billing_interval: item?.recurring?.interval === "year" ? "year" : "month",
    current_period_end: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  // +2 comodines extra al activar o renovar Pro
  if (isPro) {
    const { data: prof } = await admin.from("profiles").select("bonus_freezes").eq("id", uid).maybeSingle();
    if (prof && (prof.bonus_freezes ?? 0) < 2) {
      await admin.from("profiles").update({ bonus_freezes: 2 }).eq("id", uid);
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);

  const url = env("SUPABASE_URL");
  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));

  // 1. Webhook oficial de Stripe (firma HMAC-SHA256)
  const stripeSig = req.headers.get("stripe-signature");
  if (stripeSig) {
    const raw = await req.text();
    const ok = await verifyStripeSig(raw, stripeSig, env("STRIPE_WEBHOOK_SECRET"));
    if (!ok) return json({ error: "firma_invalida" }, 400);
    const evt = JSON.parse(raw);
    const { error: dup } = await admin.from("stripe_events").insert({ id: evt.id, type: evt.type });
    if (dup) return json({ received: true, duplicate: true });

    const obj = evt.data?.object ?? {};
    if (evt.type === "checkout.session.completed") {
      if (obj.subscription) {
        await syncSubFromStripe(admin, String(obj.subscription), String(obj.client_reference_id || obj.metadata?.user_id || ""));
      } else if (obj.mode === "payment" && obj.payment_status === "paid") {
        const uid = String(obj.client_reference_id || obj.metadata?.user_id || "");
        if (uid) {
          await admin.from("subscriptions").upsert({
            user_id: uid,
            plan: "pro",
            status: "active",
            provider: "stripe",
            customer_id: String(obj.customer || ""),
            subscription_id: String(obj.id || ""),
            price_cents: Number(obj.amount_total || 7999),
            billing_interval: "lifetime",
            current_period_end: null,
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id" });
          const { data: prof } = await admin.from("profiles").select("bonus_freezes").eq("id", uid).maybeSingle();
          if (prof && (prof.bonus_freezes ?? 0) < 3) {
            await admin.from("profiles").update({ bonus_freezes: 3 }).eq("id", uid);
          }
        }
      }
    } else if (evt.type?.startsWith("customer.subscription.") && obj.id) {
      await syncSubFromStripe(admin, String(obj.id), String(obj.metadata?.user_id || ""));
    }
    return json({ received: true });
  }

  // 2. Acciones autenticadas del usuario (Checkout, Portal, Cancelar al borrar cuenta)
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const asUser = createClient(url, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) return json({ error: "sin_sesion" }, 401);
    if (!env("STRIPE_SECRET_KEY")) return json({ error: "stripe_sin_configurar" }, 503);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    if (action === "checkout") {
      const plan = body.plan === "monthly" ? "monthly" : body.plan === "lifetime" ? "lifetime" : "annual";
      const priceId = plan === "monthly" ? env("STRIPE_PRICE_MONTHLY")
        : plan === "lifetime" ? env("STRIPE_PRICE_LIFETIME")
        : env("STRIPE_PRICE_ANNUAL");
      if (!priceId) return json({ error: "stripe_sin_configurar" }, 503);

      const { data: sub } = await admin.from("subscriptions").select("customer_id").eq("user_id", user.id).maybeSingle();
      const p = new URLSearchParams({
        mode: plan === "lifetime" ? "payment" : "subscription",
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        success_url: SITE + "?pro=ok",
        cancel_url: SITE + "?pro=cancel",
        client_reference_id: user.id,
        "metadata[user_id]": user.id,
        allow_promotion_codes: "true",
      });
      if (plan !== "lifetime") p.set("subscription_data[metadata][user_id]", user.id);
      if (plan === "annual") p.set("subscription_data[trial_period_days]", "7");
      if (sub?.customer_id) p.set("customer", sub.customer_id);
      else if (user.email) p.set("customer_email", user.email);

      const session = await stripeApi("/checkout/sessions", "POST", p);
      return json({ url: session.url });
    }

    if (action === "portal") {
      const { data: sub } = await admin.from("subscriptions").select("customer_id").eq("user_id", user.id).maybeSingle();
      if (!sub?.customer_id) return json({ error: "sin_suscripcion" }, 400);
      const p = new URLSearchParams({ customer: sub.customer_id, return_url: SITE });
      const portal = await stripeApi("/billing_portal/sessions", "POST", p);
      return json({ url: portal.url });
    }

    if (action === "cancel") {
      const { data: sub } = await admin.from("subscriptions").select("subscription_id").eq("user_id", user.id).maybeSingle();
      if (sub?.subscription_id) await stripeApi(`/subscriptions/${sub.subscription_id}`, "DELETE").catch(() => {});
      return json({ ok: true });
    }

    return json({ error: "accion" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || "stripe_error" }, 500);
  }
});
