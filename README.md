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
```
Se deshacen solas: no dejan datos.

## Recordatorio diario

Cada persona lo activa en *Tú → Recordatorio diario* y elige la hora. pg_cron llama a `avisos` cada hora en punto;
solo avisa si ese día aún no ha llegado a su mínimo. En iPhone hace falta instalar la app en la pantalla de inicio
(iOS 16.4 o posterior). Las claves VAPID y el secreto del reloj se generan y viven en `app_secrets` (sin acceso
para el navegador).

> GitHub desactiva los workflows programados de un repo público tras 60 días sin actividad. Si eso pasa, el ping
> se reactiva desde la pestaña *Actions*. Mientras la app se use a diario, Supabase no se pausa de todos modos.

## Pendiente / ideas

- Aviso push cuando un rival te adelanta (hoy el aviso es dentro de la app).
