// 3678% · Edge Function «apple»: compras de Apple (App Store, StoreKit 2) para 3678% Pro.
// - action "verify" (con sesión): la app de iPhone envía la transacción firmada (JWS) tras comprar o al abrir.
//   Se verifica la firma de Apple, que la compra sea de esta app y de ESTE usuario (appAccountToken) y se
//   activa Pro. La app solo cierra la transacción en Apple cuando esto responde ok.
// - Notificaciones del servidor de Apple v2 (sin sesión, body.signedPayload): renovaciones, fallos de cobro,
//   periodo de gracia, bajas y reembolsos, aunque la app esté cerrada. URL en App Store Connect:
//   https://hbbohenhfndohjtkdsyf.supabase.co/functions/v1/apple
// Desplegar con verify_jwt = false (Apple no envía JWT; lo protege la firma).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { AppleVerifyError, verifyAppleJWS } from "./verify.ts";

const BUNDLE_ID = "com.p3678.app";
const PRODUCTS: Record<string, "month" | "year"> = {
  "com.p3678.app.pro.mensual": "month",
  "com.p3678.app.pro.anual": "year",
};
const PRO_STATUSES = ["active", "trialing", "past_due"];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (k: string) => Deno.env.get(k) ?? "";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } }

// Raíz de confianza: Apple Root CA - G3, descargada de apple.com (HTTPS) una vez por instancia.
// APPLE_ROOT_CA_B64 (opcional) la fija sin descargarla.
let rootCache: Uint8Array | null = null;
async function appleRoots(): Promise<Uint8Array[]> {
  if (!rootCache) {
    const fixed = env("APPLE_ROOT_CA_B64");
    if (fixed) rootCache = Uint8Array.from(atob(fixed), (c) => c.charCodeAt(0));
    else {
      const r = await fetch("https://www.apple.com/certificateauthority/AppleRootCA-G3.cer");
      if (!r.ok) throw new HttpError(503, "raiz_no_disponible");
      rootCache = new Uint8Array(await r.arrayBuffer());
    }
  }
  return [rootCache];
}

// deno-lint-ignore no-explicit-any
type Db = any;
type Tx = Record<string, unknown>;

async function grantFreezes(admin: Db, uid: string, n: number) {
  const { data: prof } = await admin.from("profiles").select("bonus_freezes").eq("id", uid).maybeSingle();
  if (prof && (prof.bonus_freezes ?? 0) < n) await admin.from("profiles").update({ bonus_freezes: n }).eq("id", uid);
}

// Aplica una transacción verificada al usuario. `grace` = fin del periodo de gracia si Apple lo indica.
async function applyTransaction(admin: Db, tx: Tx, expectedUid?: string, grace?: Date | null) {
  if (tx.bundleId !== BUNDLE_ID) throw new HttpError(400, "compra_invalida");
  const interval = PRODUCTS[String(tx.productId)];
  if (!interval) throw new HttpError(400, "compra_invalida");
  const uid = String(tx.appAccountToken || "").toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(uid)) throw new HttpError(400, "compra_invalida");
  if (expectedUid && uid !== expectedUid.toLowerCase()) throw new HttpError(403, "otra_cuenta");
  const original = String(tx.originalTransactionId || "");
  if (!original) throw new HttpError(400, "compra_invalida");

  // Una misma suscripción de Apple no puede dar Pro a dos cuentas
  const { data: other } = await admin.from("subscriptions").select("user_id").eq("subscription_id", original).neq("user_id", uid).limit(1);
  if (other?.length) throw new HttpError(403, "otra_cuenta");

  const { data: cur } = await admin.from("subscriptions").select("*").eq("user_id", uid).maybeSingle();
  // Un Pro vivo de Stripe (o Founder) no se pisa con Apple
  if (cur && cur.provider === "stripe" && cur.plan === "pro" && PRO_STATUSES.includes(cur.status) &&
      (cur.billing_interval === "lifetime" || !cur.current_period_end || new Date(cur.current_period_end) > new Date())) {
    return { ok: true, changed: false, kept: "stripe" };
  }

  const now = new Date();
  const expires = tx.expiresDate ? new Date(Number(tx.expiresDate)) : null;
  const revoked = !!tx.revocationDate;
  // Una transacción más antigua (por ejemplo, reenviada al abrir) no deshace una renovación ya registrada
  if (cur && cur.provider === "apple" && cur.subscription_id === original && !revoked && !grace &&
      cur.current_period_end && expires && new Date(cur.current_period_end) > expires) {
    return { ok: true, changed: false };
  }
  const inGrace = !revoked && !!grace && grace > now;
  const live = !revoked && ((expires && expires > now) || inGrace);
  const trial = Number(tx.offerType) === 1 && (tx.offerDiscountType === "FREE_TRIAL" || Number(tx.price) === 0);
  const status = revoked ? "canceled" : inGrace && !(expires && expires > now) ? "past_due" : live ? (trial ? "trialing" : "active") : "canceled";
  const periodEnd = inGrace && grace && (!expires || grace > expires) ? grace : expires;
  const row = {
    user_id: uid,
    plan: live ? "pro" : "free",
    status,
    provider: "apple",
    customer_id: null,
    subscription_id: original,
    price_cents: tx.price ? Math.round(Number(tx.price) / 10) : 0, // Apple envía milésimas
    billing_interval: interval,
    current_period_end: periodEnd ? periodEnd.toISOString() : null,
    updated_at: now.toISOString(),
  };
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error) throw new HttpError(500, "bd_error");
  if (live) await grantFreezes(admin, uid, 2);
  const changed = !cur || cur.plan !== row.plan || cur.status !== row.status || cur.provider !== "apple" ||
    String(cur.current_period_end ?? "").slice(0, 19) !== String(row.current_period_end ?? "").slice(0, 19);
  return { ok: true, changed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  try {
    const body = await req.json().catch(() => ({}));

    // 1. Notificación del servidor de Apple (v2)
    if (typeof body.signedPayload === "string") {
      const roots = await appleRoots();
      const n = await verifyAppleJWS(body.signedPayload, roots);
      const data = (n.data ?? {}) as Record<string, unknown>;
      if (data.bundleId && data.bundleId !== BUNDLE_ID) return json({ ok: true, ignored: "bundle" });
      if (typeof data.signedTransactionInfo !== "string") return json({ ok: true }); // TEST u otras sin transacción
      const tx = await verifyAppleJWS(data.signedTransactionInfo, roots);
      let grace: Date | null = null;
      if (typeof data.signedRenewalInfo === "string") {
        const renewal = await verifyAppleJWS(data.signedRenewalInfo, roots);
        if (renewal.gracePeriodExpiresDate) grace = new Date(Number(renewal.gracePeriodExpiresDate));
      }
      try {
        await applyTransaction(admin, tx, undefined, grace);
      } catch (e) {
        // Compras sin cuenta de 3678% (appAccountToken vacío) o de otra app: se confirman a Apple sin hacer nada
        if (e instanceof HttpError && e.status < 500) return json({ ok: true, ignored: e.code });
        throw e;
      }
      return json({ ok: true, type: n.notificationType });
    }

    // 2. Acciones de la app (con sesión)
    const auth = req.headers.get("Authorization") ?? "";
    const asUser = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) throw new HttpError(401, "sin_sesion");
    if (body.action !== "verify" || typeof body.jws !== "string") throw new HttpError(400, "accion");
    const tx = await verifyAppleJWS(body.jws, await appleRoots());
    return json(await applyTransaction(admin, tx, user.id));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    if (e instanceof AppleVerifyError) { console.warn("[apple] verificación:", e.message); return json({ error: "compra_invalida" }, 400); }
    console.error("[apple]", e);
    return json({ error: "interno" }, 500);
  }
});
