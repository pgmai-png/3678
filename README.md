# 3678%

**1,01³⁶⁵ = 37,78.** Un 1% mejor cada día son +3678% en un año. Fallar un día cuesta un 1%.

PWA para mejorar en tus ámbitos de vida (estudios, cuerpo, dinero…) y competir con amigos en una liga mensual.
Mezcla lo mejor de *Progreso personal* (ámbitos con nivel, registro libre que puntúa la IA, misiones e informe con IA, radar)
y de *Nexus* (hábitos de un toque, liga mensual con distancia al rival, rachas, comodines, logros, ruleta de castigo).

## Cómo funciona

| Pieza | Regla |
|---|---|
| **Índice** | Empieza en +0%. Día con XP ≥ tu mínimo diario → ×1,01. Día fallado → ×0,99 (salvo comodín). Hora de Madrid. |
| **Hábitos** | Cada uno con sus días de la semana (p. ej. gimnasio L-X-V). Fuera de su día no se puede marcar. |
| **Mínimo diario** | Cambiarlo cuenta desde mañana: el historial no se reescribe (tabla `goal_changes`). |
| **Comodines** | Empiezas con 1; +1 cada 7 días seguidos (máx. 2). Se gastan solos al fallar un día. |
| **XP** | Hábitos 5-40 · registro con IA 5-50 por ámbito · registro sin IA 5-30 (por minutos) · misiones 5-100. **Tope de 250 XP al día.** |
| **Niveles** | Global: 60·n·(n−1) XP. Por ámbito: 25·n·(n−1). |
| **Liga** | Hasta 8 personas. Gana quien más XP suma en el mes. El día 1, el último gira la ruleta (el servidor elige el castigo). |
| **Privacidad en la liga** | Los amigos ven XP, índice, racha, hábitos y misiones cumplidos y el *ámbito* de los registros, nunca su texto. |

## Coste: 0 €

| Servicio | Plan |
|---|---|
| GitHub Pages | Gratis (web estática) |
| Supabase | Plan gratuito (2 proyectos; este es el segundo, Nexus es el primero) |
| IA | Cadena de proveedores gratuitos, en este orden: **Groq** (~1.000 peticiones/día por modelo) → **Gemini Flash-Lite** → **OpenRouter `:free`** (incluye DeepSeek). Solo se usan los que tengan clave. Máx. 25 llamadas por persona y día |

> **Privacidad (RGPD):** en los planes gratuitos, los proveedores de IA pueden usar lo que se les envía para mejorar sus modelos.
> La app lo avisa en *Tú → Cuenta*. No escribáis datos de salud ni de terceros en los registros.
> Las cuentas se pueden borrar desde la app (borrado en cascada de todos los datos).

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | Shell con CSP estricta (solo este sitio, `*.supabase.co` y Google Fonts) |
| `config.js` | URL y clave **anon/publishable** de Supabase. Vacío → **modo demo** |
| `app.js` | Cliente: `remoteApi()` (Supabase) y `demoApi()` (misma lógica en localStorage) |
| `styles.css` | Sistema visual (claro y oscuro) |
| `sw.js`, `manifest.json`, `icon*` | Instalable y con caché offline (network-first) |
| `supabase/migrations/001_esquema.sql` | Tablas, RLS y funciones de juego. El navegador nunca escribe XP |
| `supabase/migrations/002_endurecer.sql`, `003_realismo.sql`, `004_recordatorio.sql` | Seguridad; días por hábito e historial del mínimo; suscripciones push, secretos internos y reloj pg_cron |
| `supabase/functions/avisos/index.ts` | Recordatorio diario por push. Genera y guarda sus claves VAPID en la BD; la llama pg_cron cada hora |
| `.github/workflows/keepalive.yml` | Ping cada 3 días para que Supabase gratuito no pause el proyecto |
| `supabase/functions/ia/index.ts` | Edge Function: puntuar registros, generar misiones, informe semanal. Descubre los modelos de cada proveedor y salta al siguiente si uno falla o se queda sin cuota |

## Desarrollo local

```bash
python -m http.server 8678
```
Abrir http://localhost:8678 → arranca en modo demo (botón «Cargar un ejemplo con 4 semanas de datos»).

## Puesta en marcha (una vez)

1. **Supabase** → *New project* (región `eu-west`), copia la contraseña de la BD a tu gestor.
2. **SQL Editor** → pega `supabase/migrations/001_esquema.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email**: desactiva *Confirm email* (con el SMTP gratuito de Supabase
   solo salen unos pocos emails por hora). Si lo dejas activo, funciona igual pero cada alta espera al email.
4. **Authentication → URL Configuration** → *Site URL* = la URL de GitHub Pages (para el enlace de recuperar contraseña).
5. **Claves de IA gratis** (basta con una; cuantas más, más margen). Van como secretos de Supabase, nunca en el código:
   - Groq: https://console.groq.com/keys
   - Gemini: https://aistudio.google.com/apikey
   - OpenRouter: https://openrouter.ai/keys (con 10 $ de saldo una sola vez, los modelos `:free` pasan de ~50 a ~1.000 al día)
   ```bash
   supabase secrets set GROQ_API_KEY=... GEMINI_API_KEY=... OPENROUTER_API_KEY=... --project-ref <ref>
   supabase functions deploy ia --project-ref <ref> --use-api
   ```
   Opcionales: `AI_ORDER=groq,gemini,openrouter,deepseek` para cambiar el orden; `GROQ_MODEL`, `GEMINI_MODEL`,
   `OPENROUTER_MODEL` para fijar un modelo; `DEEPSEEK_API_KEY` si algún día quieres el DeepSeek oficial (de pago, barato).
6. Rellena `config.js` con *Project URL* y la clave *anon/publishable* (Settings → API).
7. Publica en GitHub Pages desde `main`.

## Pruebas

```bash
supabase db query --linked -f supabase/tests/test_001.sql   # espera ERROR «TEST_OK …»
supabase db query --linked -f supabase/tests/test_003.sql
supabase db query --linked -f supabase/tests/test_004.sql
supabase db query --linked -f supabase/tests/test_021.sql
supabase db query --linked -f supabase/tests/test_022.sql   # intentos de abuso: todos deben fallar
```
Se deshacen solas: no dejan datos.

## Recordatorio diario

Cada persona lo activa en *Tú → Recordatorio diario* y elige la hora. pg_cron llama a `avisos` cada hora en punto;
solo avisa si ese día aún no ha llegado a su mínimo. En iPhone hace falta instalar la app en la pantalla de inicio
(iOS 16.4 o posterior). Las claves VAPID y el secreto del reloj se generan y viven en `app_secrets` (sin acceso
para el navegador).

> GitHub desactiva los workflows programados de un repo público tras 60 días sin actividad. Si eso pasa, el ping
> se reactiva desde la pestaña *Actions*. Mientras la app se use a diario, Supabase no se pausa de todos modos.

## Cobros con Stripe (Pro)

La función `stripe` ya está desplegada. Mientras no tenga claves, la app muestra «Pagos activándose muy pronto».
Precios en la app: 4,99 €/mes · 29,99 €/año (7 días gratis, solo la primera vez) · Founder 79,99 € pago único.

**Reglas que aplica el servidor**
- Pro mientras la suscripción esté `active`, `trialing` o `past_due` (cobro fallido que Stripe aún reintenta).
- La prueba gratis del anual es solo para quien nunca ha tenido una suscripción.
- Si ya eres Pro no se puede volver a pagar (salvo pasar de suscripción a Founder; la suscripción antigua se cancela sola).
- Un Founder nunca pierde Pro por eventos de una suscripción antigua.
- El webhook es idempotente y, si falla al procesar, Stripe lo reintenta.

**Puesta en marcha — primero en modo test, después en real**
1. Cuenta de Stripe (España) y, para cobrar de verdad, verificación de identidad y cuenta bancaria.
2. *Productos* → «3678% Pro» con tres precios: 4,99 € mensual recurrente, 29,99 € anual recurrente y 79,99 € pago único.
   Decide con tu gestor si los precios **incluyen IVA** (lo habitual para particulares) y si activas *Stripe Tax*
   (si lo activas, añade el secreto `STRIPE_AUTOMATIC_TAX=1`).
3. *Configuración → Facturación → Portal de clientes*: permitir cancelar, cambiar tarjeta y ver facturas.
4. *Configuración → Facturación → Suscripciones y correos*: reintentos inteligentes activados, correos de pago fallido
   y «si fallan todos los reintentos: cancelar la suscripción».
5. *Desarrolladores → Webhooks* → endpoint `https://hbbohenhfndohjtkdsyf.supabase.co/functions/v1/stripe` con los eventos
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` y
   `customer.subscription.deleted`. Copia su *secreto de firma* (`whsec_…`).
6. Guarda los secretos sin que pasen por el chat (PowerShell, en la carpeta del proyecto; pide cada valor oculto):
   ```powershell
   $p = @(); foreach ($n in "STRIPE_SECRET_KEY","STRIPE_WEBHOOK_SECRET","STRIPE_PRICE_MONTHLY","STRIPE_PRICE_ANNUAL","STRIPE_PRICE_LIFETIME") { $s = Read-Host "Pega $n" -AsSecureString; $k = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)); if ($k) { $p += "$n=$k" } }; if ($p) { supabase secrets set @p --project-ref hbbohenhfndohjtkdsyf }; Remove-Variable p, s, k
   ```
7. Prueba completa en modo test con la tarjeta `4242 4242 4242 4242`: alta anual con prueba, mensual, Founder,
   cobro fallido (`4000 0000 0000 0341`), cancelar desde el portal y borrar la cuenta.
8. Repite los pasos 2-6 en modo real (las claves, precios y webhook de test y de real son distintos).

**Antes de cobrar (legal)**: los Términos deben decir precio, renovación automática, cómo cancelar y el derecho
de desistimiento de 14 días; revísalos con tu gestor o abogado. Stripe exige también un correo de soporte y una
política de reembolsos visibles.

## Google Play (Android)

La app de Android (`android/`) muestra la web dentro de una WebView y añade el recordatorio nativo.
Ficha, formularios y gráficos listos en [`store/google-play.md`](store/google-play.md).

1. **Clave de subida, una sola vez**: `python tools/crear-clave-android.py`. Pide una contraseña oculta, guarda
   la clave en `Documentos/3678-firma-android/upload.p12` y crea los secretos `KEYSTORE_B64` y `KEYSTORE_PASS`
   en GitHub. Guarda el archivo y la contraseña en tu gestor: sin ellos no podrás actualizar la app.
2. **Compilar**: GitHub → *Actions* → «Build Android» → *Run workflow*. Genera `3678.aab` (para Play) y `3678.apk`.
   La opción «solo compilar» usa una clave desechable y no publica nada.
3. En la app de Play **no se vende Pro** (Google exige su sistema de cobro para suscripciones digitales):
   no aparece ningún botón de compra. Quien ya es Pro por la web lo sigue siendo.
4. Rellena `contactEmail` en `config.js`: lo muestran `privacidad.html` y `borrar-cuenta.html`, que Play exige.

## Seguridad (auditoría 2026-12-04)

- El navegador nunca escribe XP, Pro ni comodines: solo funciones del servidor. `subscriptions` solo la escribe el webhook.
- Límites del plan en el servidor (`_plan_limit`): Free 4 habilidades · 5 retos · 1 liga; Pro 12 · 8 · 5.
- `is_pro` solo responde sobre uno mismo; «anon» no puede ejecutar ninguna función de `public`.
- Cuota de IA reservada antes de llamar (no se puede superar con peticiones en paralelo).
- Avisos de liga calculados en el servidor; códigos de liga con freno (15 fallos/hora).
- No se borra una cuenta con suscripción viva; la app la cancela antes.
- Lo que no se puede proteger en una web: temas, simulador y PNG sin marca son solo visuales y viven en el navegador.

## Pendiente / ideas

- Aviso push cuando un rival te adelanta (hoy el aviso es dentro de la app).
