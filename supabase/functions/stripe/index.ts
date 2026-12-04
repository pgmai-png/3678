// 3678% · Edge Function «stripe»
// Checkout web (sin la comisión de las tiendas), portal de cliente, cancelación al borrar la cuenta
// y webhook verificado (HMAC-SHA256) e idempotente.
//
// Secretos (Supabase → Edge Functions → Secrets; NUNCA en el repo):
//   STRIPE_SECRET_KEY            sk_test_… o sk_live_…
//   STRIPE_WEBHOOK_SECRET        whsec_… del endpoint de webhook
//   STRIPE_PRICE_MONTHLY / STRIPE_PRICE_ANNUAL / STRIPE_PRICE_LIFETIME   price_…
//   STRIPE_AUTOMATIC_TAX=1       (opcional) IVA automático con Stripe Tax
// Eventos del webhook: checkout.session.completed, customer.subscription.created,
//   customer.subscription.updated, customer.subscription.deleted
// Desplegar con verify_jwt = false: Stripe no envía JWT; la firma es la que protege el webhook.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SITE = "https://pgmai-png.github.io/3678/";
// Pro mientras Stripe reintenta un cobro fallido (past_due): no se castiga una tarjeta caducada al instante
const PRO_STATUSES = new Set(["active", "trialing", "past_due"]);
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

// Firma de Stripe: «t=…,v1=…[,v1=…]». Puede traer varias v1 mientras se rota el secreto.
export async function verifyStripeSig(payload: string, sigHeader: string, secret: string, now = Date.now() / 1000): Promise<boolean> {
  if (!sigHeader || !secret) return false;
  let ts = "";
  const sigs: string[] = [];
  for (const kv of sigHeader.split(",")) {
    const i = kv.indexOf("=");
    const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim();
    if (k === "t") ts = v;
    else if (k === "v1") sigs.push(v);
  }
  if (!ts || !sigs.length || Math.abs(now - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((v1) => {
    if (v1.length !== hex.length) return false;
    let diff = 0;
    for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
    return diff === 0;
  });
}

// deno-lint-ignore no-explicit-any
type Db = any;

async function grantFreezes(admin: Db, uid: string, n: number) {
  const { data: prof } = await admin.from("profiles").select("bonus_freezes").eq("id", uid).maybeSingle();
  if (prof && (prof.bonus_freezes ?? 0) < n) await admin.from("profiles").update({ bonus_freezes: n }).eq("id", uid);
}

// Siempre se relee la suscripción en Stripe: así da igual el orden en que lleguen los eventos
async function syncSubFromStripe(admin: Db, subId: string, fallbackUid?: string) {
  const sub = await stripeApi(`/subscriptions/${subId}`);
  const uid = String(sub.metadata?.user_id || fallbackUid || "");
  if (!uid) return;
  const { data: current } = await admin.from("subscriptions").select("billing_interval,status,subscription_id").eq("user_id", uid).maybeSingle();
  // Un Founder (pago único) nunca se degrada por eventos de una suscripción antigua
  if (current?.billing_interval === "lifetime" && current?.status === "active") return;
  // Evento atrasado de otra suscripción ya sustituida: no pisa la vigente
  if (current?.subscription_id?.startsWith("sub_") && current.subscription_id !== sub.id && PRO_STATUSES.has(current.status) && !PRO_STATUSES.has(sub.status)) return;

  const item = sub.items?.data?.[0];
  const price = item?.price;
  const status = String(sub.status || "inactive");
  const KNOWN = ["inactive", "trialing", "active", "past_due", "canceled", "incomplete", "incomplete_expired", "unpaid", "paused"];
  const mapped = KNOWN.includes(status) ? status : "inactive";
  const isPro = PRO_STATUSES.has(mapped);
  // Desde la API 2025-03-31 el fin de periodo vive en cada línea, no en la suscripción
  const periodEnd = sub.current_period_end ?? item?.current_period_end ?? null;
  const { error } = await admin.from("subscriptions").upsert({
    user_id: uid,
    plan: isPro ? "pro" : "free",
    status: mapped,
    provider: "stripe",
    customer_id: String(sub.customer || ""),
    subscription_id: String(sub.id || ""),
    price_cents: Number(price?.unit_amount || 0),
    billing_interval: price?.recurring?.interval === "year" ? "year" : "month",
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw new Error("bd: " + error.message);
  if (isPro) await grantFreezes(admin, uid, 2);
}

// deno-lint-ignore no-explicit-any
async function handleEvent(admin: Db, evt: Record<string, any>) {
  const obj = evt.data?.object ?? {};
  if (evt.type === "checkout.session.completed") {
    const uid = String(obj.client_reference_id || obj.metadata?.user_id || "");
    if (obj.subscription) {
      await syncSubFromStripe(admin, String(obj.subscription), uid);
    } else if (obj.mode === "payment" && obj.payment_status === "paid" && uid) {
      const { error } = await admin.from("subscriptions").upsert({
        user_id: uid,
        plan: "pro",
        status: "active",
        provider: "stripe",
        customer_id: String(obj.customer || ""),
        subscription_id: String(obj.id || ""),
        price_cents: Number(obj.amount_total || 0),
        billing_interval: "lifetime",
        current_period_end: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) throw new Error("bd: " + error.message);
      await grantFreezes(admin, uid, 3);
      // Si tenía una suscripción mensual/anual viva, se cancela para no cobrarle dos veces
      const old = String(obj.metadata?.replaces_sub || "");
      if (old.startsWith("sub_")) await stripeApi(`/subscriptions/${old}`, "DELETE").catch(() => {});
    }
  } else if (String(evt.type || "").startsWith("customer.subscription.") && obj.id) {
    await syncSubFromStripe(admin, String(obj.id), String(obj.metadata?.user_id || ""));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);

  const url = env("SUPABASE_URL");
  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));

  // 1. Webhook de Stripe (firma HMAC-SHA256)
  const stripeSig = req.headers.get("stripe-signature");
  if (stripeSig) {
    const raw = await req.text();
    if (!(await verifyStripeSig(raw, stripeSig, env("STRIPE_WEBHOOK_SECRET")))) return json({ error: "firma_invalida" }, 400);
    const evt = JSON.parse(raw);
    const { error: dup } = await admin.from("stripe_events").insert({ id: evt.id, type: evt.type });
    if (dup) return json({ received: true, duplicate: true });
    try {
      await handleEvent(admin, evt);
      return json({ received: true });
    } catch (e) {
      // Se borra la marca para que el reintento de Stripe sí se procese
      await admin.from("stripe_events").delete().eq("id", evt.id);
      console.error("[stripe] webhook", evt.type, (e as Error).message);
      return json({ error: "procesando" }, 500);
    }
  }

  // 2. Acciones del usuario con sesión: checkout, portal, cancelar al borrar cuenta
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const asUser = createClient(url, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) return json({ error: "sin_sesion" }, 401);
    if (!env("STRIPE_SECRET_KEY")) return json({ error: "stripe_sin_configurar" }, 503);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const { data: sub } = await admin.from("subscriptions")
      .select("customer_id,subscription_id,status,plan,billing_interval").eq("user_id", user.id).maybeSingle();
    const hasPro = !!sub && sub.plan === "pro" && PRO_STATUSES.has(sub.status);

    if (action === "checkout") {
      const plan = body.plan === "monthly" ? "monthly" : body.plan === "lifetime" ? "lifetime" : "annual";
      // Ya es Pro: solo se permite pasar de suscripción a Founder. Lo demás, desde el portal.
      if (hasPro && (plan !== "lifetime" || sub.billing_interval === "lifetime")) return json({ error: "ya_pro" }, 409);
      const priceId = plan === "monthly" ? env("STRIPE_PRICE_MONTHLY")
        : plan === "lifetime" ? env("STRIPE_PRICE_LIFETIME")
        : env("STRIPE_PRICE_ANNUAL");
      if (!priceId) return json({ error: "stripe_sin_configurar" }, 503);

      const p = new URLSearchParams({
        mode: plan === "lifetime" ? "payment" : "subscription",
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        success_url: SITE + "?pro=ok",
        cancel_url: SITE + "?pro=cancel",
        client_reference_id: user.id,
        "metadata[user_id]": user.id,
        allow_promotion_codes: "true",
        locale: "es",
      });
      if (plan === "lifetime") {
        // Pago único: cliente y factura para poder entrar al portal y descargar el recibo
        if (!sub?.customer_id) p.set("customer_creation", "always");
        p.set("invoice_creation[enabled]", "true");
        if (hasPro && sub?.subscription_id?.startsWith("sub_")) p.set("metadata[replaces_sub]", sub.subscription_id);
      } else {
        p.set("subscription_data[metadata][user_id]", user.id);
        // Prueba de 7 días solo la primera vez: quien ya tuvo una suscripción no repite
        if (plan === "annual" && !sub?.subscription_id?.startsWith("sub_")) p.set("subscription_data[trial_period_days]", "7");
      }
      if (sub?.customer_id) p.set("customer", sub.customer_id);
      else if (user.email) p.set("customer_email", user.email);
      if (env("STRIPE_AUTOMATIC_TAX") === "1") {
        p.set("automatic_tax[enabled]", "true");
        p.set("billing_address_collection", "required");
        if (sub?.customer_id) { p.set("customer_update[address]", "auto"); p.set("customer_update[name]", "auto"); }
      }

      const session = await stripeApi("/checkout/sessions", "POST", p);
      return json({ url: session.url });
    }

    if (action === "portal") {
      if (!sub?.customer_id) return json({ error: "sin_suscripcion" }, 400);
      const portal = await stripeApi("/billing_portal/sessions", "POST", new URLSearchParams({ customer: sub.customer_id, return_url: SITE, locale: "es" }));
      return json({ url: portal.url });
    }

    if (action === "cancel") {
      // Al borrar la cuenta: se cancela en Stripe y se marca ya aquí, para que delete_account pueda seguir
      if (sub?.subscription_id?.startsWith("sub_") && PRO_STATUSES.has(sub.status)) {
        await stripeApi(`/subscriptions/${sub.subscription_id}`, "DELETE");
        await admin.from("subscriptions").update({ status: "canceled", plan: "free", updated_at: new Date().toISOString() }).eq("user_id", user.id);
      }
      return json({ ok: true });
    }

    return json({ error: "accion" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || "stripe_error" }, 500);
  }
});
