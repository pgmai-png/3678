// Verificación de los JWS firmados por Apple (transacciones y notificaciones del App Store, StoreKit 2).
// Hace las mismas comprobaciones que la librería oficial de Apple (SignedDataVerifier):
//   1. Cabecera ES256 con cadena x5c de 3 certificados: hoja → intermedio → raíz.
//   2. La raíz es exactamente una de las raíces de confianza (Apple Root CA - G3).
//   3. Cada certificado está vigente y firmado por el siguiente.
//   4. Hoja e intermedio llevan los OID de Apple para el App Store.
//   5. La firma del JWS es válida con la clave de la hoja.
import * as x509 from "npm:@peculiar/x509@1.14.3";

const OID_APPLE_LEAF = "1.2.840.113635.100.6.11.1";
const OID_APPLE_INTERMEDIATE = "1.2.840.113635.100.6.2.1";

const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const fromB64url = (s: string) => fromB64(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

export class AppleVerifyError extends Error {}

export async function verifyAppleJWS(jws: string, roots: Uint8Array[], now = new Date()): Promise<Record<string, unknown>> {
  const parts = String(jws || "").split(".");
  if (parts.length !== 3) throw new AppleVerifyError("jws_formato");
  let header: { alg?: string; x5c?: string[] };
  try { header = JSON.parse(new TextDecoder().decode(fromB64url(parts[0]))); } catch { throw new AppleVerifyError("jws_cabecera"); }
  if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length !== 3) throw new AppleVerifyError("jws_cabecera");

  const [leaf, intermediate, root] = header.x5c.map((c) => new x509.X509Certificate(fromB64(c)));
  if (!roots.some((r) => sameBytes(new Uint8Array(root.rawData), r))) throw new AppleVerifyError("raiz_desconocida");
  for (const c of [leaf, intermediate, root]) {
    if (now < c.notBefore || now > c.notAfter) throw new AppleVerifyError("certificado_caducado");
  }
  if (!(await leaf.verify({ publicKey: intermediate.publicKey, signatureOnly: true }))) throw new AppleVerifyError("cadena_invalida");
  if (!(await intermediate.verify({ publicKey: root.publicKey, signatureOnly: true }))) throw new AppleVerifyError("cadena_invalida");
  if (!leaf.getExtension(OID_APPLE_LEAF) || !intermediate.getExtension(OID_APPLE_INTERMEDIATE)) throw new AppleVerifyError("no_es_apple");

  const key = await leaf.publicKey.export({ name: "ECDSA", namedCurve: "P-256" } as EcKeyImportParams, ["verify"]);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromB64url(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!ok) throw new AppleVerifyError("firma_invalida");
  return JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
}
