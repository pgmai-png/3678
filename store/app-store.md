# 3678% · App Store (iPhone)

La app de iPhone está en `ios-app/` (Capacitor 8 + plugin propio de compras StoreKit 2). La web va **dentro** de la
app y Pro se compra con Apple; el servidor (`supabase/functions/apple`) verifica cada compra antes de dar Pro.
Compila en un Mac de GitHub (workflow «Build iOS»); para subirla hace falta tu cuenta de Apple.
Lo marcado con 🔑 solo lo puedes hacer tú.

## 1. Cuenta y acuerdos (🔑)

1. **Apple Developer Program**: 99 €/año (developer.apple.com → Enroll). Como persona física basta tu Apple ID.
2. En App Store Connect → *Acuerdos, impuestos y banca*: acepta el **acuerdo de apps de pago** y rellena banco e
   impuestos. Sin esto las suscripciones no funcionan, ni siquiera en pruebas.
3. **App Store Small Business Program** (apúntate en developer.apple.com): Apple se queda el **15 %** en vez del 30 %
   mientras factures menos de 1 M$ al año.

## 2. La app en App Store Connect (🔑)

*Apps → + → Nueva app*: plataforma iOS, nombre `3678%: Hábitos y Liga`, idioma Español (España),
bundle ID `com.p3678.app` (si no aparece, la primera subida del workflow lo registra), SKU `3678`.

## 3. Suscripciones (🔑, copiar tal cual)

*Funciones → Suscripciones → Crear grupo* «3678% Pro». Dentro, dos productos con **estos ID exactos** (la app los busca así):

| ID de producto | Duración | Precio | Nombre visible | Descripción |
|---|---|---|---|---|
| `com.p3678.app.pro.mensual` | 1 mes | 4,99 € | 3678% Pro mensual | Más IA, simulador de año y comodines extra |
| `com.p3678.app.pro.anual` | 1 año | 29,99 € | 3678% Pro anual | Más IA, simulador de año y comodines extra |

- En el anual: *Oferta introductoria* → **Gratis, 1 semana**, para nuevos suscriptores (la app la muestra sola si Apple
  dice que el usuario tiene derecho).
- Captura para la revisión de la compra: `store/app-store-iap-review.png`.
- Los precios en otros países los calcula Apple a partir del de España.

## 4. Avisos del servidor de Apple (🔑)

*App → Información de la app → Notificaciones del servidor del App Store*, **versión 2**, en Producción y en Sandbox:

```
https://hbbohenhfndohjtkdsyf.supabase.co/functions/v1/apple
```

Así las renovaciones, los cobros fallidos y las bajas llegan aunque la app esté cerrada. Pulsa «Enviar notificación de
prueba»: la función responde 200.

## 5. Subir la app sin Mac (🔑 una vez, luego automático)

1. App Store Connect → *Usuarios y acceso → Integraciones → API de App Store Connect* → genera una clave con rol
   **App Manager**. Descarga el `.p8` (solo se puede una vez) y apunta *Key ID* e *Issuer ID*.
2. Tu *Team ID* está en developer.apple.com → *Membership*.
3. Guarda los cuatro secretos en GitHub sin que pasen por el chat (PowerShell, en la carpeta del proyecto):
   ```powershell
   $env:GH_TOKEN = gh auth token -u pgmai-png; foreach ($n in "ASC_KEY_ID","ASC_ISSUER_ID","APPLE_TEAM_ID") { $s = Read-Host "Pega $n" -AsSecureString; $v = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)); gh secret set $n --repo pgmai-png/3678 --body $v }; $f = Read-Host "Ruta del archivo .p8"; gh secret set ASC_KEY_P8_B64 --repo pgmai-png/3678 --body ([Convert]::ToBase64String([IO.File]::ReadAllBytes($f))); Remove-Item Env:GH_TOKEN; Remove-Variable s, v
   ```
4. GitHub → *Actions* → «Subir iOS a TestFlight» → *Run workflow*. En 10-30 min aparece en TestFlight.
   (Este workflow está **sin probar** hasta que exista la cuenta: si falla, el log dice qué falta.)

## 6. Probar antes de enviar (🔑)

- *TestFlight*: instálala en tu iPhone. Las compras en TestFlight usan **sandbox** (no se cobra).
- Comprueba: entrar, marcar un reto, el recordatorio, comprar el anual (debe ofrecer 7 días gratis), «Restaurar compras»,
  «Gestionar suscripción» y que tras la compra eres Pro también en la web con la misma cuenta.

## 7. Ficha de la App Store

| Campo | Valor |
|---|---|
| Nombre (30) | `3678%: Hábitos y Liga` |
| Subtítulo (30) | `Mejora un 1% cada día` |
| Categoría | Salud y forma física (secundaria: Productividad) |
| Palabras clave (100) | `hábitos,rutina,racha,objetivos,productividad,motivación,liga,amigos,disciplina,progreso,IA` |
| URL de soporte | https://pgmai-png.github.io/3678/privacidad.html#derechos |
| URL de privacidad | https://pgmai-png.github.io/3678/privacidad.html |
| Capturas 6,9" | `store/app-store-screenshots/*.png` (1320×2868) |
| Dispositivos | Solo iPhone |

**Texto promocional (170)**: `Cada día que cumples, tu índice sube un 1%. Un año entero son +3678%. Compite con tus amigos en una liga mensual.`

**Descripción**: la misma que en `google-play.md`, añadiendo al final:

```
3678% PRO
Suscripción opcional: 30 análisis de IA al día e informe semanal, simulador de año, más habilidades, retos y ligas, +2 comodines y temas exclusivos. Mensual o anual (con 7 días gratis para nuevos suscriptores). El pago se carga a tu cuenta de Apple y se renueva automáticamente salvo que lo canceles al menos 24 horas antes del final del periodo, desde Ajustes > tu nombre > Suscripciones.
Términos de uso: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacidad: https://pgmai-png.github.io/3678/privacidad.html
```

## 8. Privacidad de la app (etiquetas)

¿Rastreo entre apps y webs de otras empresas? **No**. Datos vinculados a ti (ninguno se usa para rastrear):

| Tipo | Para qué |
|---|---|
| Información de contacto → Correo electrónico | Funcionalidad de la app |
| Contenido del usuario → Otro contenido (retos, registros) | Funcionalidad de la app |
| Identificadores → ID de usuario | Funcionalidad de la app |
| Compras → Historial de compras | Funcionalidad de la app |
| Uso → Interacción con el producto | Analíticas |

Clasificación por edad: sin contenido sensible; marca «interacción entre usuarios» (ligas privadas). Debería salir 4+.

## 9. Notas para el revisor de Apple (pegar en *Información de revisión*)

```
3678% es una app de hábitos: cada día que el usuario cumple su mínimo, su índice sube un 1%.
Cuenta de prueba: (pon aquí el email y la contraseña de una cuenta solo para revisión).
- Pro es una suscripción auto-renovable con compras dentro de la app (StoreKit): Perfil > 3678% Pro.
  Incluye «Restaurar compras» y enlaces a términos y privacidad.
- El usuario puede borrar su cuenta en la app: Perfil > Ajustes > Cuenta > Borrar cuenta.
- La IA puntúa los textos que escribe el usuario; se avisa en Privacidad.
- El recordatorio diario usa notificaciones locales y solo avisa si ese día aún no se ha cumplido el mínimo.
```

## Limitaciones conocidas en iPhone

- Los avisos de la liga (adelantamientos, «toques») llegan por notificaciones web, que no existen dentro de una app de
  iOS. En iPhone llega el recordatorio diario; los avisos de liga se ven al abrir la app. Para tenerlos fuera haría falta
  configurar notificaciones de Apple (APNs) con la cuenta de desarrollador.
- El plan Founder (pago único) no se vende en iPhone: solo mensual y anual.
