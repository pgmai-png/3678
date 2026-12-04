# 3678% · Publicar en Google Play, paso a paso

Todo lo técnico está hecho y verificado en GitHub (Android 16 / API 36, AAB, firma, permisos).
Esto es lo que queda, en orden. Lo marcado con 🔑 solo lo puedes hacer tú.

## A. Una vez, antes de abrir la cuenta (10 minutos)

1. 🔑 **Correo de soporte** en `config.js` → `contactEmail: 'soporte@…'`. Sube el cambio (lo muestran
   `privacidad.html` y `borrar-cuenta.html`, y Play lo publica en la ficha).
2. 🔑 **Clave de subida**: `python tools/crear-clave-android.py`. Pide una contraseña oculta, guarda
   `Documentos/3678-firma-android/upload.p12` y crea los secretos de GitHub.
   **Guarda el archivo y la contraseña en tu gestor de contraseñas.**
3. **Compilar la versión buena**: GitHub → *Actions* → «Build Android» → *Run workflow* (sin «solo compilar»).
   Descarga `3678.aab` del artefacto de esa ejecución.
4. 🔑 **Cuenta para los revisores de Google**: crea en la app una cuenta con un email y una contraseña que no
   uses en nada más. Va en *Contenido de la app → Acceso a la app*.

## B. Cuando decidas publicar (el reloj empieza aquí)

| Día | Qué hacer |
|---|---|
| 0 | 🔑 Abrir la cuenta de desarrollador (25 €, verificación de identidad: puede tardar 1-3 días). |
| 1 | Crear la app y rellenar *Contenido de la app* con [`google-play.md`](google-play.md). Activar *Play App Signing*. |
| 1 | *Prueba cerrada* → subir `3678.aab` → añadir a los testers (abajo) → enviar a revisión. |
| 1-3 | Google revisa la prueba cerrada. Cuando la aprueba, **los testers instalan desde su enlace**. |
| 3-17 | **14 días seguidos con al menos 12 testers** con la app instalada. No la desinstaléis. |
| 17 | *Solicitar acceso a producción* (preguntas sobre la prueba). Respuesta en unos días. |
| ~20 | Publicar en producción. |

**Cuenta Año Nuevo hacia atrás**: entre verificación, revisiones y los 14 días son unos 20-25 días. Para estar en
Play el 1 de enero habría que abrir la cuenta hacia el 7 de diciembre; si no, apunta a mediados de enero.
Mientras tanto, la web (https://pgmai-png.github.io/3678/) funciona en cualquier móvil y cobra con Stripe.

## Testers (12 personas, 14 días)

Necesitan una cuenta de Google (Gmail) y un Android. Pide **14-15** por si alguno falla.

Mensaje para copiar:

```
¡Hola! Voy a sacar 3678%, una app para mejorar un 1% cada día y competir con amigos.
Para publicarla en Google Play necesito 12 personas que la prueben 14 días.

1. Pásame el Gmail que usas en el móvil (Android).
2. Cuando te llegue el enlace de Google Play, ábrelo y pulsa «Convertirse en tester».
3. Instala la app y NO la desinstales en 14 días. Con abrirla de vez en cuando vale.

¡Gracias! Si quieres, te meto en una liga conmigo 😉
```

## Qué contestar cuando Google pregunte por la prueba

- *¿Cómo reclutaste testers?* Amigos y conocidos que van a usar la app y su liga.
- *¿Qué feedback recibiste y qué cambiaste?* Anota durante los 14 días 2-3 cosas que te digan y lo que se
  ajuste (aunque sean detalles): Google lo valora más que un «todo bien».
- *¿Está lista para producción?* Sí: mismo contenido que la web, que ya usan personas reales.

## Comprobado

- Compila con Android 16 (targetSdk 36), `versionCode` sube solo en cada compilación.
- Permisos: internet, estado de red, notificaciones, vibración y reprogramar el aviso al reiniciar. Ninguno sensible.
- En la app de Play no aparece ninguna compra de Pro (probado: sin botón Pro, sin precios, sin «días gratis»).
- Recordatorio nativo: no avisa si ese día ya has cumplido.
- Privacidad y borrado de cuenta públicos, sin errores.
