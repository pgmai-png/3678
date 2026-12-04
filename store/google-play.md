# 3678% · Ficha y formularios de Google Play

Todo lo que pide Play Console, listo para copiar. Revisa lo marcado con ⚠️.

## Datos básicos

| Campo | Valor |
|---|---|
| Nombre de la app (máx. 30) | `3678%: Hábitos y Liga` |
| Paquete | `com.p3678.app` |
| Categoría | Salud y bienestar (alternativa: Productividad) |
| Etiquetas | Hábitos · Motivación · Productividad |
| Precio | Gratis |
| Anuncios | No contiene anuncios |
| Compras en la app | **No** (Pro solo se vende en la web; la app de Play no muestra ni enlaza la compra) |
| Correo de contacto | ⚠️ Tu correo de soporte (el mismo que pongas en `config.js` → `contactEmail`) |
| Web | https://pgmai-png.github.io/3678/ |
| Política de privacidad | https://pgmai-png.github.io/3678/privacidad.html |
| Borrar cuenta (URL) | https://pgmai-png.github.io/3678/borrar-cuenta.html |

## Descripción corta (máx. 80)

`Mejora un 1% cada día: retos, misiones con IA y una liga mensual con tus amigos.`

## Descripción completa (máx. 4000)

```
1,01 elevado a 365 es 37,78. Mejorar un 1% cada día te deja un +3678% en un año. Empeorar un 1% cada día te deja en el 3%. 3678% convierte esa idea en algo que puedes ver cada mañana.

TU ÍNDICE
Cada día que llegas a tu mínimo, tu índice sube un 1%. Cada día que fallas, baja un 1%. Lo ves en una curva frente a la curva ideal, con la cuenta atrás del día y una proyección de dónde acabarás el día 365.

RETOS QUE SE MARCAN CON UN TOQUE
Crea retos diarios, semanales o mensuales en tus habilidades: estudios, deporte, dinero, trabajo, mente… Elige qué días toca cada uno y márcalo en un segundo.

MISIONES Y REGISTROS CON IA
Escribe lo que has hecho con tus palabras («estudié 2 horas y salí a correr») y la IA lo reparte entre tus habilidades, lo puntúa y te da un consejo concreto. También te propone misiones y hábitos según tu objetivo.

LIGA CON TUS AMIGOS
Crea una liga privada con un código, compite durante el mes y mira quién te adelanta. El último gira la ruleta del castigo. Puedes dar un toque a quien aún no ha cumplido hoy.

RACHAS, COMODINES Y LOGROS
Los comodines salvan tu racha un mal día. Desbloquea logros y mira tu año entero en un mapa de 365 días.

RECORDATORIO DIARIO
Un aviso a la hora que elijas, solo si ese día aún no has llegado a tu mínimo.

PRIVADO POR DISEÑO
Tus datos se guardan en la Unión Europea. Tus amigos solo ven tu progreso, nunca el texto de tus registros. Puedes exportar o borrar tu cuenta desde la app cuando quieras.
```

## Clasificación de contenido (cuestionario IARC)

- Categoría: «Utilidad, productividad, comunicación u otro».
- Violencia, sexo, lenguaje, drogas, apuestas: **No**.
- ¿Los usuarios interactúan o comparten contenido? **Sí**: ligas privadas por código (nombres, progreso y textos de castigos entre amigos). Sin chat ni mensajes libres entre desconocidos.
- ¿Comparte la ubicación? **No**. ¿Compras digitales? **No**.
- Resultado esperado: PEGI 3 / Para todos, con la nota «Los usuarios interactúan».
- Público objetivo: **16 años o más** (la app pide 14+, pero marcar 16+ evita las reglas de la Política de Familias).

## Seguridad de los datos

¿Recoge o comparte datos? **Sí**. ¿Cifrados en tránsito? **Sí** (HTTPS). ¿Se pueden borrar? **Sí** (en la app y en la URL de borrado).

| Tipo de dato | Recogido | Compartido* | Opcional | Para qué |
|---|---|---|---|---|
| Email | Sí | No | No | Gestión de la cuenta |
| Nombre (nombre en la liga) | Sí | No | No | Funcionalidad de la app |
| Contenido generado (registros, retos, misiones) | Sí | **Sí** (proveedor de IA) | Sí | Funcionalidad de la app |
| Interacciones con la app (eventos de uso) | Sí | No | No | Analíticas |
| ID de dispositivo o de notificaciones (push) | Sí | No | Sí | Funcionalidad (recordatorio) |
| Historial de compras (estado Pro) | Sí | No | Sí | Funcionalidad de la app |

\* «Compartido» = enviado a un tercero que no actúa solo como encargado. Los textos que puntúa la IA van a Groq, Google u OpenRouter, que en sus planes gratuitos pueden usarlos para mejorar sus modelos: por eso se declara como compartido. Supabase (alojamiento) y Stripe (pagos web) son encargados del tratamiento y no cuentan como «compartido».

## Acceso a la app (para los revisores)

La app necesita iniciar sesión. ⚠️ Crea tú una cuenta de prueba (email y contraseña que no uses en nada más) y ponla en *Contenido de la app → Acceso a la app* con estas instrucciones:

```
1. Abre la app y pulsa «Ya tengo cuenta».
2. Entra con el email y la contraseña de abajo.
3. Todas las funciones están disponibles; no hay compras dentro de la app.
```

## Recursos gráficos

| Recurso | Archivo | Medida |
|---|---|---|
| Icono | `icon-512.png` | 512×512 |
| Gráfico de cabecera | `store/feature-graphic.png` | 1024×500 |
| Capturas de teléfono | `store/screenshots/*.png` | 1080×2400 |

## Pasos en Play Console

1. Cuenta de desarrollador (25 €). Si es **personal y nueva**: prueba cerrada con **12 personas durante 14 días seguidos** antes de pedir producción. Empieza cuanto antes.
2. Crear app → nombre, idioma español (España), app, gratis.
3. **Firma**: activa *Play App Signing* y sube el `3678.aab` firmado con tu clave de subida (`tools/crear-clave-android.py`).
4. Rellena *Contenido de la app* con lo de arriba (privacidad, acceso, anuncios, clasificación, público, seguridad de datos, borrado de cuenta).
5. Ficha de Play Store con los textos y gráficos de arriba.
6. Prueba cerrada → añade a tus 12 testers por email → sube el AAB → 14 días → *Solicitar acceso a producción*.
